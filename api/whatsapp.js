import { createHmac, timingSafeEqual } from 'node:crypto'
import { extractIncoming, processSalesTurn } from '../whatsapp/engine.mjs'
import { buildFollowupPlan } from '../whatsapp/followups.mjs'
import {
  getChat,
  upsertChat,
  recordMessage,
  updateMessageDeliveryStatus,
  listMessages,
  saveOrder,
  listChats,
  listOrders,
  listCampaigns,
  listKnowledge,
  listMedia,
  getAutomationSettings,
  cancelPendingFollowups,
  scheduleFollowups,
  recordEvent
} from '../whatsapp/store.mjs'

export const config = {
  api: {
    bodyParser: false
  }
}

const eq = (a, b) => {
  const x = Buffer.from(a || '')
  const y = Buffer.from(b || '')
  return x.length === y.length && timingSafeEqual(x, y)
}

async function readRawBody(req, limit = 1048576) {
  const chunks = []
  let total = 0
  for await (const chunk of req) {
    total += chunk.length
    if (total > limit) throw Object.assign(new Error('Payload too large'), { statusCode: 413 })
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

function buildWhatsAppPayload(to, text, buttons, media = null) {
  const isVideo = Boolean(media?.url && (/\.mp4(\?|$)/i.test(media.url) || media.category === 'PRODUCT_USAGE_VIDEO'))
  if (Array.isArray(buttons) && buttons.length > 0 && buttons.length <= 3) {
    const interactive = {
      type: 'button',
      body: { text },
      action: {
        buttons: buttons.map(b => ({
          type: 'reply',
          reply: { id: b.id, title: String(b.title || '').slice(0, 20) }
        }))
      }
    }
    if (media?.url && /^https:\/\//i.test(media.url)) {
      interactive.header = isVideo
        ? { type: 'video', video: { link: media.url } }
        : { type: 'image', image: { link: media.url } }
    }
    return { messaging_product: 'whatsapp', to, type: 'interactive', interactive }
  }
  if (media?.url && /^https:\/\//i.test(media.url)) {
    return isVideo
      ? { messaging_product: 'whatsapp', to, type: 'video', video: { link: media.url, caption: text.slice(0, 1024) } }
      : { messaging_product: 'whatsapp', to, type: 'image', image: { link: media.url, caption: text.slice(0, 1024) } }
  }
  return { messaging_product: 'whatsapp', to, type: 'text', text: { body: text } }
}

async function sendWhatsAppMessage(to, text, buttons, media, env) {
  const send = async payload => {
    const resp = await fetch(`https://graph.facebook.com/v27.0/${env.WA_PHONE_ID}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.WA_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000)
    })
    const data = await resp.json().catch(() => ({}))
    return { ok: resp.ok, status: resp.status, data }
  }

  let res = await send(buildWhatsAppPayload(to, text, buttons, media))
  // Automatic graceful fallback if media header failed on Meta API
  if (!res.ok && media) {
    res = await send(buildWhatsAppPayload(to, text, buttons, null))
  }
  // Retry once on transient 5xx / 429
  if (!res.ok && (res.status >= 500 || res.status === 429)) {
    await new Promise(r => setTimeout(r, 700))
    res = await send(buildWhatsAppPayload(to, text, buttons, null))
  }
  return res
}

async function processMessage(m, echo, contactName, env) {
  // Ignore WhatsApp emoji reactions completely (never reply, never overwrite last_message, never pause AI)
  if (m?.type === 'reaction') return

  const phone = echo ? m.to : m.from
  const now = Date.now()
  if (!/^\d{7,15}$/.test(phone) || !m.id || !(Math.abs(now - Number(m.timestamp) * 1000) < 3600000)) return

  const state = await getChat(phone, env)
  const { body, referralAdId, ctwaClid } = extractIncoming(m)

  // Coexistence echo protection: manual reply from phone pauses AI automatically
  if (echo) {
    if (state) {
      await upsertChat({ ...state, stage: 'manual', sales_stage: 'HUMAN_HANDOVER', ai_paused: true }, env)
      await cancelPendingFollowups(phone, 'human_echo_takeover', env)
    }
    return
  }

  // Ensure chat row exists before inserting message (FK constraint)
  const baseChat = {
    ...(state || {}),
    phone,
    customer_name: contactName || state?.customer_name || null,
    stage: state?.stage || 'details',
    lang: state?.lang || 'en',
    ai_paused: Boolean(state?.ai_paused),
    last_message: body || `[${m.type || 'media'}]`,
    unread_count: (state?.unread_count || 0) + 1,
    last_incoming_at: new Date().toISOString()
  }
  await upsertChat(baseChat, env)

  // Deduplicate by Meta message ID BEFORE any AI or order logic
  const inMediaId = m.image?.id || m.video?.id || m.document?.id || m.audio?.id || null
  const inMediaTag = inMediaId ? `wa_media:${m.type}:${inMediaId}` : null
  const inCaption = m.image?.caption || m.video?.caption || m.document?.caption || ''
  const isNew = await recordMessage(
    {
      wa_message_id: m.id,
      phone,
      direction: 'in',
      sender: 'customer',
      body: body || inCaption || `[${m.type || 'media'}]`,
      media_category: inMediaTag
    },
    env
  )
  if (!isNew) return

  // Cancel any pending follow-ups immediately because customer replied
  await cancelPendingFollowups(phone, 'customer_replied', env)

  // If staff manually paused AI on this chat from Cloud Inbox, log incoming message & stay quiet
  if (baseChat.ai_paused) return

  // Load database-driven campaigns, knowledge base, media library, settings & recent context
  const [campaigns, knowledgeMap, mediaLibrary, settings, recentMessages] = await Promise.all([
    listCampaigns(env),
    listKnowledge(env),
    listMedia(env),
    getAutomationSettings(env),
    listMessages(phone, env)
  ])

  const plan = await processSalesTurn({
    message: m,
    chat: baseChat,
    recentMessages,
    campaigns,
    knowledgeMap,
    mediaLibrary,
    settings,
    apiKey: env.GEMINI_API_KEY
  })

  // Persist updated conversation state, language profile, attribution, and draft order
  // Concurrency guard: re-read latest chat row so parallel webhooks (e.g. Ad Click + "Hi dr" 1s later)
  // NEVER overwrite a freshly detected SI/TA language or active product with a low-confidence English fallback!
  const freshChat = (await getChat(phone, env)) || baseChat
  const mergedPatch = { ...plan.chatPatch }
  const isDiscoverySwitch = Array.isArray(plan.intents) && plan.intents.some(i =>
    ['GENERAL_PRODUCT_DISCOVERY', 'OTHER_PRODUCTS_INQUIRY', 'NEW_PRODUCTS_INQUIRY'].includes(i)
  )
  if (freshChat.active_product_id && !mergedPatch.active_product_id && !isDiscoverySwitch) {
    mergedPatch.active_product_id = freshChat.active_product_id
    mergedPatch.active_campaign_id = freshChat.active_campaign_id
    mergedPatch.origin_campaign_id = freshChat.origin_campaign_id || mergedPatch.origin_campaign_id
    mergedPatch.origin_ad_id = freshChat.origin_ad_id || mergedPatch.origin_ad_id
  }
  if (
    freshChat.lang && freshChat.lang !== 'en' &&
    mergedPatch.detected_language === 'en' &&
    Number(mergedPatch.language_confidence || 0) < 0.65 &&
    !mergedPatch.explicit_language_preference
  ) {
    mergedPatch.lang = freshChat.lang
    mergedPatch.detected_language = freshChat.detected_language || freshChat.lang
    mergedPatch.preferred_language = freshChat.preferred_language || freshChat.lang
    mergedPatch.preferred_script = freshChat.preferred_script
    mergedPatch.communication_style = freshChat.communication_style
  }
  if (freshChat.ai_paused && !mergedPatch.ai_paused) {
    mergedPatch.ai_paused = true
  }
  await upsertChat({ ...freshChat, ...mergedPatch }, env)

  // Record lead / analytics & structured AI debug trace (redacted, zero secrets!)
  await recordEvent({
    phone,
    event_type: state ? 'message_in' : 'new_lead',
    product_id: plan.chatPatch.active_product_id,
    campaign_id: plan.chatPatch.active_campaign_id,
    ad_id: referralAdId || plan.chatPatch.latest_ad_id,
    lang: plan.chatPatch.lang,
    meta: {
      wa_message_id: m.id,
      redacted_input: String(body || '').replace(/\d{7,15}/g, '[PHONE]').slice(0, 140),
      ctwa_clid: ctwaClid || null,
      ...(plan.debugTrace || {})
    }
  }, env)

  if (plan.aiUsed) {
    await recordEvent({
      phone,
      event_type: 'gemini_usage',
      product_id: plan.chatPatch.active_product_id,
      campaign_id: plan.chatPatch.active_campaign_id,
      lang: plan.chatPatch.lang
    }, env)
  }

  if (plan.handover) {
    await recordEvent({
      phone,
      event_type: 'human_handover',
      product_id: plan.chatPatch.active_product_id,
      campaign_id: plan.chatPatch.active_campaign_id,
      lang: plan.chatPatch.lang,
      meta: { reason: plan.handoverReason }
    }, env)
  }

  // Idempotent order creation — confirm to customer ONLY after DB write succeeds
  let replyText = plan.text
  if (plan.createOrder) {
    try {
      const saved = await saveOrder(plan.createOrder, env)
      if (!saved.duplicate) {
        await recordEvent({
          phone,
          event_type: 'order_confirmed',
          product_id: plan.createOrder.product_id,
          campaign_id: plan.createOrder.campaign_id,
          ad_id: plan.createOrder.attribution_ad_id,
          lang: plan.createOrder.lang,
          meta: { total_amount: plan.createOrder.total_amount, order_ref: plan.createOrder.order_ref }
        }, env)
      }
    } catch (err) {
      console.error('Order persistence failed:', err?.message || 'unknown')
      replyText = 'We received your confirmation, and our team is finalizing your order right now 💕 We will confirm shortly.'
    }
  }

  if (plan.cancelFollowups) {
    await cancelPendingFollowups(phone, plan.optedOut ? 'opted_out' : plan.handover ? 'human_handover' : 'closed', env)
  } else if (plan.scheduleFollowups && !plan.optedOut && !plan.handover) {
    const duePlan = buildFollowupPlan({
      phone,
      campaignId: plan.chatPatch.active_campaign_id,
      productId: plan.chatPatch.active_product_id,
      lang: plan.chatPatch.lang,
      settings
    })
    await scheduleFollowups(duePlan, env)
  }

  if (!replyText) return

  try {
    const sent = await sendWhatsAppMessage(phone, replyText, plan.buttons, plan.media, env)
    const waOutId = sent?.data?.messages?.[0]?.id || null
    const btnSummary = Array.isArray(plan.buttons) && plan.buttons.length
      ? `\n\n[Buttons: ${plan.buttons.map(b => b.title).join(' | ')}]`
      : ''
    await recordMessage({
      wa_message_id: waOutId,
      phone,
      direction: 'out',
      sender: plan.aiUsed ? 'ai' : 'bot',
      body: `${replyText}${btnSummary}`,
      media_category: plan.media?.category || null,
      intent: plan.intents?.[0] || null,
      ai_used: plan.aiUsed,
      delivery_status: sent.ok ? 'sent' : 'failed'
    }, env)
    await recordEvent({
      phone,
      event_type: 'whatsapp_send',
      product_id: plan.chatPatch.active_product_id,
      campaign_id: plan.chatPatch.active_campaign_id,
      lang: plan.chatPatch.lang,
      meta: {
        ok: sent.ok,
        http_status: sent.status,
        error: sent.ok ? null : (sent?.data?.error?.message || `HTTP ${sent.status}`),
        media: plan.media?.category || null
      }
    }, env)
  } catch (err) {
    console.error('WhatsApp send failed:', err?.message || 'unknown')
  }
}

export default async function handler(req, res) {
  const env = process.env
  res.setHeader('Cache-Control', 'no-store')

  // Authenticated queue inspection endpoint
  if (req.method === 'GET' && req.query?.view === 'queue') {
    if (!env.WA_QUEUE_SECRET || !eq(req.headers.authorization, `Bearer ${env.WA_QUEUE_SECRET}`)) {
      return res.status(403).end()
    }
    const [chats, orders] = await Promise.all([listChats(env), listOrders(env)])
    return res.status(200).json({ chats, orders })
  }

  // Meta Webhook verification handshake
  if (req.method === 'GET') {
    const mode = req.query?.['hub.mode']
    const token = req.query?.['hub.verify_token']
    const challenge = req.query?.['hub.challenge']
    if (mode === 'subscribe' && env.WA_VERIFY_TOKEN && eq(token, env.WA_VERIFY_TOKEN)) {
      res.setHeader('Content-Type', 'text/plain')
      return res.status(200).send(String(challenge || ''))
    }
    return res.status(403).end()
  }

  if (req.method !== 'POST') return res.status(405).end()

  for (const key of ['WA_APP_SECRET', 'WA_PHONE_ID', 'WA_TOKEN']) {
    if (!env[key]) return res.status(500).json({ error: `Missing ${key}` })
  }

  try {
    const raw = await readRawBody(req)
    const sig = req.headers['x-hub-signature-256']
    const expected = 'sha256=' + createHmac('sha256', env.WA_APP_SECRET).update(raw).digest('hex')
    if (!eq(sig, expected)) return res.status(403).end()

    const body = JSON.parse(raw.toString('utf8'))
    for (const entry of body.entry || []) {
      for (const { value: v } of entry.changes || []) {
        if (v.metadata?.phone_number_id !== env.WA_PHONE_ID) continue
        // Track outgoing delivery status updates (sent / delivered / read / failed)
        for (const st of v.statuses || []) {
          if (st.id && st.status) await updateMessageDeliveryStatus(st.id, st.status, env)
        }
        const contactMap = new Map()
        for (const c of v.contacts || []) {
          if (c.wa_id && c.profile?.name) contactMap.set(c.wa_id, c.profile.name)
        }
        for (const m of v.message_echoes || []) await processMessage(m, true, null, env)
        for (const m of v.messages || []) await processMessage(m, false, contactMap.get(m.from) || null, env)
      }
    }
    return res.status(200).end()
  } catch (err) {
    console.error('Webhook error:', err?.message || 'unknown')
    return res.status(err?.statusCode || 500).end()
  }
}
