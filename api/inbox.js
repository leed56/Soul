import { timingSafeEqual } from 'node:crypto'
import { processSalesTurn } from '../whatsapp/engine.mjs'
import { evaluateFollowupEligibility, getFollowupMessage } from '../whatsapp/followups.mjs'
import {
  isDbConfigured,
  listChats,
  listMessages,
  listOrders,
  markRead,
  setAiPaused,
  upsertChat,
  getChat,
  recordMessage,
  updateOrderStatus,
  listCampaigns,
  upsertCampaign,
  listKnowledge,
  upsertKnowledge,
  listMedia,
  upsertMedia,
  getAutomationSettings,
  saveAutomationSettings,
  cancelPendingFollowups,
  listDueFollowups,
  updateFollowup,
  listEvents
} from '../whatsapp/store.mjs'

const eq = (a, b) => {
  const x = Buffer.from(a || '')
  const y = Buffer.from(b || '')
  return x.length === y.length && timingSafeEqual(x, y)
}

function isAuthorized(req, env) {
  const expected = env.WA_QUEUE_SECRET || env.WA_VERIFY_TOKEN
  if (!expected) return false
  const auth = req.headers.authorization || ''
  return eq(auth, `Bearer ${expected}`)
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  const chunks = []
  for await (const c of req) chunks.push(c)
  const raw = Buffer.concat(chunks).toString('utf8')
  return raw ? JSON.parse(raw) : {}
}

function computeAnalytics({ chats, orders, campaigns, events }) {
  const leadsByProduct = {}
  const leadsByLang = {}
  const leadsByAd = {}
  let handovers = 0
  let optedOut = 0

  for (const c of chats) {
    const pid = c.active_product_id || (c.stage?.startsWith('pinky:') ? 'PINKY_CREAM' : 'BRIDAL_COMBO')
    leadsByProduct[pid] = (leadsByProduct[pid] || 0) + 1
    const lang = c.preferred_language || c.detected_language || c.lang || 'en'
    leadsByLang[lang] = (leadsByLang[lang] || 0) + 1
    if (c.initial_ad_id) leadsByAd[c.initial_ad_id] = (leadsByAd[c.initial_ad_id] || 0) + 1
    if (c.sales_stage === 'HUMAN_HANDOVER' || c.stage === 'manual') handovers++
    if (c.opted_out || c.sales_stage === 'OPTED_OUT' || c.stage === 'optout') optedOut++
  }

  let confirmedOrders = 0
  let deliveredOrders = 0
  let cancelledOrders = 0
  let grossSales = 0
  let deliveredRevenue = 0

  for (const o of orders) {
    const amt = Number(o.total_amount || 0) || (String(o.product || '').includes('4,800') ? 4800 : 9799)
    if (o.status === 'cancelled' || o.status === 'returned') {
      cancelledOrders++
    } else {
      confirmedOrders++
      grossSales += amt
      if (o.status === 'delivered') {
        deliveredOrders++
        deliveredRevenue += amt
      }
    }
  }

  const totalAdSpendLkr = campaigns.reduce((s, c) => s + Number(c.ad_spend_lkr || 0), 0)
  const uniqueCustomers = chats.length
  const geminiCalls = events.filter(e => e.event_type === 'gemini_usage').length
  const waSends = events.filter(e => e.event_type === 'whatsapp_send').length

  return {
    uniqueCustomers,
    leadsByProduct,
    leadsByLang,
    leadsByAd,
    confirmedOrders,
    deliveredOrders,
    cancelledOrders,
    grossSales,
    deliveredRevenue,
    handovers,
    optedOut,
    totalAdSpendLkr,
    costPerLeadLkr: totalAdSpendLkr > 0 && uniqueCustomers > 0 ? Math.round(totalAdSpendLkr / uniqueCustomers) : null,
    costPerOrderLkr: totalAdSpendLkr > 0 && confirmedOrders > 0 ? Math.round(totalAdSpendLkr / confirmedOrders) : null,
    roas: totalAdSpendLkr > 0 && grossSales > 0 ? Number((grossSales / totalAdSpendLkr).toFixed(2)) : null,
    geminiCalls,
    waSends
  }
}

export default async function handler(req, res) {
  const env = process.env
  res.setHeader('Cache-Control', 'no-store')

  if (!isAuthorized(req, env)) {
    return res.status(401).json({ error: 'Unauthorized — enter your Cloud Inbox passcode.' })
  }

  try {
    if (req.method === 'GET') {
      const action = req.query?.action || 'overview'
      if (action === 'messages') {
        const phone = String(req.query?.phone || '').replace(/\D/g, '')
        if (!phone) return res.status(400).json({ error: 'Missing phone' })
        const messages = await listMessages(phone, env)
        await markRead(phone, env)
        return res.status(200).json({ phone, messages })
      }
      // Secure proxy to display Meta WhatsApp media (customer photos/videos/docs or staff uploads) inside Admin Chat
      if (action === 'media') {
        const mediaId = String(req.query?.id || '').replace(/[^a-zA-Z0-9_-]/g, '')
        if (!mediaId || !env.WA_TOKEN) return res.status(400).end()
        const metaResp = await fetch(`https://graph.facebook.com/v27.0/${mediaId}`, {
          headers: { Authorization: `Bearer ${env.WA_TOKEN}` },
          signal: AbortSignal.timeout(8000)
        })
        const meta = await metaResp.json().catch(() => ({}))
        if (!metaResp.ok || !meta.url) return res.status(404).end()
        const binResp = await fetch(meta.url, {
          headers: { Authorization: `Bearer ${env.WA_TOKEN}` },
          signal: AbortSignal.timeout(12000)
        })
        if (!binResp.ok) return res.status(502).end()
        const buf = Buffer.from(await binResp.arrayBuffer())
        res.setHeader('Content-Type', meta.mime_type || binResp.headers.get('content-type') || 'application/octet-stream')
        res.setHeader('Cache-Control', 'private, max-age=3600')
        return res.status(200).send(buf)
      }
      const [chats, orders, campaigns, knowledge, media, settings, events] = await Promise.all([
        listChats(env),
        listOrders(env),
        listCampaigns(env),
        listKnowledge(env),
        listMedia(env),
        getAutomationSettings(env),
        listEvents(300, env)
      ])
      const analytics = computeAnalytics({ chats, orders, campaigns, events })
      const debugLogs = events
        .filter(e => e.event_type === 'message_in' || e.event_type === 'new_lead')
        .slice(0, 30)
      return res.status(200).json({
        dbConnected: isDbConfigured(env),
        chats,
        orders,
        campaigns,
        knowledge,
        media,
        settings,
        analytics,
        debugLogs
      })
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req)
      const { action } = body

      if (action === 'reply') {
        const phone = String(body.phone || '').replace(/\D/g, '')
        const text = String(body.text || '').trim()
        const staffName = String(body.staffName || 'Team').slice(0, 40)
        if (!phone || !text) return res.status(400).json({ error: 'Phone and message text are required' })
        if (!env.WA_PHONE_ID || !env.WA_TOKEN) return res.status(500).json({ error: 'WhatsApp API not configured' })

        const resp = await fetch(`https://graph.facebook.com/v27.0/${env.WA_PHONE_ID}/messages`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${env.WA_TOKEN}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ messaging_product: 'whatsapp', to: phone, type: 'text', text: { body: text } }),
          signal: AbortSignal.timeout(8000)
        })
        const data = await resp.json().catch(() => ({}))
        if (!resp.ok) return res.status(502).json({ error: data?.error?.message || `Meta API HTTP ${resp.status}` })

        const existing = await getChat(phone, env)
        await upsertChat({
          ...(existing || {}),
          phone,
          customer_name: existing?.customer_name || null,
          stage: 'manual',
          sales_stage: 'HUMAN_HANDOVER',
          lang: existing?.lang || 'en',
          ai_paused: true,
          last_message: text,
          unread_count: 0
        }, env)
        await cancelPendingFollowups(phone, 'staff_replied', env)
        await recordMessage({ wa_message_id: data?.messages?.[0]?.id || null, phone, direction: 'out', sender: staffName, body: text }, env)
        return res.status(200).json({ ok: true })
      }

      if (action === 'reply_media') {
        const phone = String(body.phone || '').replace(/\D/g, '')
        const caption = String(body.caption || '').trim().slice(0, 1024)
        const staffName = String(body.staffName || 'Team').slice(0, 40)
        if (!phone) return res.status(400).json({ error: 'Missing phone' })
        if (!env.WA_PHONE_ID || !env.WA_TOKEN) return res.status(500).json({ error: 'WhatsApp API not configured' })

        let waType = 'image'
        let sendPayload = null
        let mediaTag = null

        if (body.mediaUrl && /^https:\/\//i.test(String(body.mediaUrl))) {
          const url = String(body.mediaUrl).trim()
          waType = /\.mp4(\?|$)/i.test(url) ? 'video' : /\.pdf(\?|$)/i.test(url) ? 'document' : 'image'
          sendPayload = {
            messaging_product: 'whatsapp',
            to: phone,
            type: waType,
            [waType]: { link: url, ...(caption ? { caption } : {}) }
          }
          mediaTag = body.mediaCategory || `url:${waType}:${url}`
        } else if (body.base64 && body.mimeType) {
          const mime = String(body.mimeType).toLowerCase()
          const fileName = String(body.fileName || 'attachment').slice(0, 80)
          const rawB64 = String(body.base64).replace(/^data:[^;]+;base64,/, '')
          const bytes = Buffer.from(rawB64, 'base64')
          if (!bytes.length || bytes.length > 4.2 * 1024 * 1024) {
            return res.status(413).json({ error: 'File too large (max 4 MB).' })
          }
          waType = mime.startsWith('video/') ? 'video' : mime.startsWith('image/') ? 'image' : 'document'

          // Upload directly to Meta WhatsApp Media API
          const form = new FormData()
          form.append('messaging_product', 'whatsapp')
          form.append('file', new Blob([bytes], { type: mime }), fileName)
          const upResp = await fetch(`https://graph.facebook.com/v27.0/${env.WA_PHONE_ID}/media`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${env.WA_TOKEN}` },
            body: form,
            signal: AbortSignal.timeout(15000)
          })
          const upData = await upResp.json().catch(() => ({}))
          if (!upResp.ok || !upData.id) {
            return res.status(502).json({ error: upData?.error?.message || `Media upload HTTP ${upResp.status}` })
          }
          sendPayload = {
            messaging_product: 'whatsapp',
            to: phone,
            type: waType,
            [waType]: {
              id: upData.id,
              ...(caption ? { caption } : {}),
              ...(waType === 'document' ? { filename: fileName } : {})
            }
          }
          mediaTag = `wa_media:${waType}:${upData.id}`
        } else {
          return res.status(400).json({ error: 'Provide an attachment file or mediaUrl' })
        }

        const resp = await fetch(`https://graph.facebook.com/v27.0/${env.WA_PHONE_ID}/messages`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${env.WA_TOKEN}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(sendPayload),
          signal: AbortSignal.timeout(10000)
        })
        const data = await resp.json().catch(() => ({}))
        if (!resp.ok) return res.status(502).json({ error: data?.error?.message || `Meta API HTTP ${resp.status}` })

        const existing = await getChat(phone, env)
        const summaryBody = caption || `[${waType}]`
        await upsertChat({
          ...(existing || {}),
          phone,
          customer_name: existing?.customer_name || null,
          stage: 'manual',
          sales_stage: 'HUMAN_HANDOVER',
          lang: existing?.lang || 'en',
          ai_paused: true,
          last_message: summaryBody,
          unread_count: 0
        }, env)
        await cancelPendingFollowups(phone, 'staff_replied_media', env)
        await recordMessage({
          wa_message_id: data?.messages?.[0]?.id || null,
          phone,
          direction: 'out',
          sender: staffName,
          body: summaryBody,
          media_category: mediaTag
        }, env)
        return res.status(200).json({ ok: true })
      }

      if (action === 'toggle_ai') {
        const phone = String(body.phone || '').replace(/\D/g, '')
        if (!phone) return res.status(400).json({ error: 'Missing phone' })
        await setAiPaused(phone, Boolean(body.ai_paused), env)
        return res.status(200).json({ ok: true, ai_paused: Boolean(body.ai_paused) })
      }

      if (action === 'order_status') {
        const { id, status } = body
        const valid = ['new', 'pending_confirmation', 'confirmed', 'packing', 'dispatched', 'delivered', 'cancelled', 'returned']
        if (!id || !valid.includes(status)) return res.status(400).json({ error: 'Invalid order id or status' })
        await updateOrderStatus(id, status, env)
        return res.status(200).json({ ok: true })
      }

      if (action === 'save_campaign') {
        const c = body.campaign || {}
        if (!c.id || !c.product_id) return res.status(400).json({ error: 'Campaign id and product_id required' })
        const saved = await upsertCampaign({
          id: String(c.id).trim(),
          name: String(c.name || c.id).trim(),
          product_id: String(c.product_id).trim(),
          ad_ids: Array.isArray(c.ad_ids) ? c.ad_ids.map(String).filter(Boolean) : String(c.ad_ids || '').split(',').map(s => s.trim()).filter(Boolean),
          selling_price: Math.max(0, Number(c.selling_price || 0)),
          delivery_charge: Math.max(0, Number(c.delivery_charge || 0)),
          free_delivery: Boolean(c.free_delivery),
          complimentary_gift: c.complimentary_gift ? String(c.complimentary_gift).trim() : null,
          in_stock: c.in_stock !== false,
          cod_enabled: c.cod_enabled !== false,
          media_url: c.media_url ? String(c.media_url).trim() : null,
          active: c.active !== false,
          ai_enabled: c.ai_enabled !== false,
          ad_spend_lkr: Math.max(0, Number(c.ad_spend_lkr || 0))
        }, env)
        return res.status(200).json({ ok: true, campaign: saved })
      }

      if (action === 'save_knowledge') {
        const k = body.knowledge || {}
        if (!k.product_id) return res.status(400).json({ error: 'product_id required' })
        const existingMap = await listKnowledge(env)
        const prev = existingMap[k.product_id] || {}
        const saved = await upsertKnowledge({ ...prev, ...k }, env)
        return res.status(200).json({ ok: true, knowledge: saved })
      }

      if (action === 'save_media') {
        const m = body.media || {}
        if (!m.id || !m.product_id || !m.category || !m.url) {
          return res.status(400).json({ error: 'id, product_id, category, and url are required' })
        }
        const saved = await upsertMedia({
          id: String(m.id).trim(),
          product_id: String(m.product_id).trim(),
          category: String(m.category).trim(),
          title: String(m.title || m.category).trim(),
          url: String(m.url).trim(),
          caption_en: m.caption_en || null,
          caption_si: m.caption_si || null,
          caption_ta: m.caption_ta || null,
          is_actual_photo: Boolean(m.is_actual_photo),
          redacted_verified: m.redacted_verified !== false,
          active: m.active !== false
        }, env)
        return res.status(200).json({ ok: true, media: saved })
      }

      if (action === 'save_settings') {
        const saved = await saveAutomationSettings(body.settings || {}, env)
        return res.status(200).json({ ok: true, settings: saved })
      }

      if (action === 'preview_reply') {
        const [campaigns, knowledgeMap, mediaLibrary, settings] = await Promise.all([
          listCampaigns(env),
          listKnowledge(env),
          listMedia(env),
          getAutomationSettings(env)
        ])
        const simChat = (body.productId || body.lang || body.stage)
          ? {
              active_product_id: body.productId || null,
              preferred_language: body.lang || null,
              explicit_language_preference: body.lang || null,
              sales_stage: body.stage || 'ENGAGED'
            }
          : null
        const plan = await processSalesTurn({
          message: {
            from: '94700000000',
            text: { body: String(body.text || '').trim() },
            referral: body.adId ? { source_id: String(body.adId) } : undefined
          },
          chat: simChat,
          campaigns,
          knowledgeMap,
          mediaLibrary,
          settings,
          apiKey: env.GEMINI_API_KEY
        })
        return res.status(200).json({ ok: true, preview: plan })
      }

      if (action === 'run_followups') {
        const [due, campaigns, settings] = await Promise.all([
          listDueFollowups(new Date().toISOString(), env),
          listCampaigns(env),
          getAutomationSettings(env)
        ])
        const campMap = new Map(campaigns.map(c => [c.id, c]))
        let sent = 0
        let cancelled = 0
        let deferred = 0
        for (const f of due) {
          const chat = await getChat(f.phone, env)
          const camp = campMap.get(f.campaign_id)
          const check = evaluateFollowupEligibility({ followup: f, chat, campaign: camp, settings })
          if (!check.allowed) {
            if (check.deferUntil) {
              await updateFollowup(f.id, { scheduled_for: check.deferUntil }, env)
              deferred++
            } else {
              await updateFollowup(f.id, { status: 'cancelled', cancel_reason: check.reason }, env)
              cancelled++
            }
            continue
          }
          if (!env.WA_PHONE_ID || !env.WA_TOKEN) continue
          const msgText = getFollowupMessage({ stepType: f.step_type, productId: f.product_id, campaign: camp, lang: f.lang })
          const payload = check.mode === 'template'
            ? { messaging_product: 'whatsapp', to: f.phone, type: 'template', template: { name: check.templateName, language: { code: f.lang || 'en' } } }
            : { messaging_product: 'whatsapp', to: f.phone, type: 'text', text: { body: msgText } }
          const resp = await fetch(`https://graph.facebook.com/v27.0/${env.WA_PHONE_ID}/messages`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${env.WA_TOKEN}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(8000)
          })
          if (resp.ok) {
            sent++
            await updateFollowup(f.id, { status: 'sent', sent_at: new Date().toISOString() }, env)
            await recordMessage({ phone: f.phone, direction: 'out', sender: 'followup', body: check.mode === 'template' ? `[Template: ${check.templateName}]` : msgText }, env)
          } else {
            await updateFollowup(f.id, { status: 'failed', cancel_reason: `http_${resp.status}` }, env)
          }
        }
        return res.status(200).json({ ok: true, checked: due.length, sent, cancelled, deferred })
      }

      if (action === 'add_contact') {
        const phone = String(body.phone || '').replace(/\D/g, '')
        const customer_name = String(body.customer_name || '').trim().slice(0, 80) || null
        const lang = ['en', 'si', 'ta'].includes(body.lang) ? body.lang : 'en'
        const interest = body.interest === 'pinky' ? 'pinky:details' : 'details'
        const note = String(body.note || '').trim().slice(0, 200) || (body.interest === 'pinky' ? 'Manual contact • Pinky Cream' : 'Manual contact')
        if (!/^\d{9,15}$/.test(phone)) {
          return res.status(400).json({ error: 'Enter a valid WhatsApp number with country code (e.g. 94771234567)' })
        }
        const existing = await getChat(phone, env)
        await upsertChat({
          ...(existing || {}),
          phone,
          customer_name: customer_name || existing?.customer_name || null,
          stage: existing?.stage || interest,
          active_product_id: body.interest === 'pinky' ? 'PINKY_CREAM' : 'BRIDAL_COMBO',
          lang,
          ai_paused: existing ? Boolean(existing.ai_paused) : false,
          last_message: existing?.last_message || note,
          unread_count: existing?.unread_count || 0
        }, env)
        return res.status(200).json({ ok: true, phone })
      }

      if (action === 'set_optout') {
        const phone = String(body.phone || '').replace(/\D/g, '')
        if (!phone) return res.status(400).json({ error: 'Missing phone' })
        const existing = await getChat(phone, env)
        if (!existing) return res.status(404).json({ error: 'Contact not found' })
        const optedOut = Boolean(body.optedOut)
        await upsertChat({
          ...existing,
          stage: optedOut ? 'optout' : 'details',
          sales_stage: optedOut ? 'OPTED_OUT' : 'ENGAGED',
          opted_out: optedOut,
          consent_marketing: !optedOut,
          ai_paused: optedOut
        }, env)
        if (optedOut) await cancelPendingFollowups(phone, 'admin_optout', env)
        return res.status(200).json({ ok: true, optedOut })
      }

      if (action === 'broadcast') {
        if (!env.WA_PHONE_ID || !env.WA_TOKEN) {
          return res.status(500).json({ error: 'WhatsApp Cloud API not configured' })
        }
        const mode = body.mode === 'text_24h' ? 'text_24h' : 'template'
        const phones = [...new Set((Array.isArray(body.phones) ? body.phones : []).map(p => String(p || '').replace(/\D/g, '')).filter(p => /^\d{9,15}$/.test(p)))].slice(0, 50)
        if (!phones.length) return res.status(400).json({ error: 'Select at least one contact' })

        const templateName = String(body.templateName || '').trim()
        const templateLang = String(body.templateLang || 'en').trim()
        const headerImageUrl = String(body.headerImageUrl || '').trim()
        const useNameVar = Boolean(body.useNameVar)
        const textBody = String(body.text || '').trim()
        const staffName = String(body.staffName || 'Promo Broadcast').slice(0, 40)

        if (mode === 'template' && !templateName) return res.status(400).json({ error: 'Enter your approved Meta Template Name' })
        if (mode === 'text_24h' && !textBody) return res.status(400).json({ error: 'Enter a promo message to send' })

        const allChats = await listChats(env)
        const chatMap = new Map(allChats.map(c => [c.phone, c]))
        const now = Date.now()

        let sent = 0
        let skippedOptOut = 0
        let skippedWindow = 0
        let failed = 0
        const errors = []

        for (const phone of phones) {
          const chat = chatMap.get(phone)
          if (chat?.opted_out || chat?.stage === 'optout' || chat?.sales_stage === 'OPTED_OUT') {
            skippedOptOut++
            continue
          }
          if (mode === 'text_24h') {
            const lastIn = chat?.last_incoming_at || chat?.updated_at
            const updatedMs = lastIn ? Date.parse(lastIn) : 0
            if (!updatedMs || now - updatedMs > 23.5 * 3600 * 1000) {
              skippedWindow++
              continue
            }
          }

          let payload
          let logText
          if (mode === 'template') {
            const components = []
            if (headerImageUrl) components.push({ type: 'header', parameters: [{ type: 'image', image: { link: headerImageUrl } }] })
            if (useNameVar) components.push({ type: 'body', parameters: [{ type: 'text', text: chat?.customer_name || 'Dear' }] })
            payload = {
              messaging_product: 'whatsapp',
              to: phone,
              type: 'template',
              template: { name: templateName, language: { code: templateLang }, ...(components.length ? { components } : {}) }
            }
            logText = `[Template: ${templateName} (${templateLang})]`
          } else {
            const personalized = textBody.replace(/\{\{name\}\}/gi, chat?.customer_name || 'Dear')
            payload = { messaging_product: 'whatsapp', to: phone, type: 'text', text: { body: personalized } }
            logText = personalized
          }

          try {
            const resp = await fetch(`https://graph.facebook.com/v27.0/${env.WA_PHONE_ID}/messages`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${env.WA_TOKEN}`, 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
              signal: AbortSignal.timeout(8000)
            })
            const data = await resp.json().catch(() => ({}))
            if (!resp.ok) {
              failed++
              if (errors.length < 5) errors.push(`${phone}: ${data?.error?.message || resp.status}`)
              continue
            }
            sent++
            await recordMessage({ wa_message_id: data?.messages?.[0]?.id || null, phone, direction: 'out', sender: staffName, body: logText }, env)
          } catch (err) {
            failed++
            if (errors.length < 5) errors.push(`${phone}: ${err?.message || 'network error'}`)
          }
        }
        return res.status(200).json({ ok: true, sent, skippedOptOut, skippedWindow, failed, errors })
      }

      if (action === 'update_wa_profile') {
        const appId = env.WA_APP_ID || '904751525268288'
        if (!env.WA_PHONE_ID || !env.WA_TOKEN) return res.status(500).json({ error: 'WA_PHONE_ID or WA_TOKEN not configured' })
        const logoUrl = String(body.logoUrl || 'https://www.amsoulmate.com/images/wa_profile_logo.jpg').trim()

        // 1. Upload logo via Meta Resumable Upload API to get profile_picture_handle
        let handle = null
        try {
          const imgResp = await fetch(logoUrl, { signal: AbortSignal.timeout(10000) })
          if (imgResp.ok) {
            const bytes = Buffer.from(await imgResp.arrayBuffer())
            const mime = imgResp.headers.get('content-type') || 'image/png'
            const initResp = await fetch(`https://graph.facebook.com/v22.0/${appId}/uploads?file_length=${bytes.length}&file_type=${encodeURIComponent(mime)}`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${env.WA_TOKEN}` },
              signal: AbortSignal.timeout(10000)
            })
            const init = await initResp.json().catch(() => ({}))
            if (init.id) {
              const upResp = await fetch(`https://graph.facebook.com/v22.0/${init.id}`, {
                method: 'POST',
                headers: { Authorization: `OAuth ${env.WA_TOKEN}`, file_offset: '0', 'Content-Type': 'application/octet-stream' },
                body: bytes,
                signal: AbortSignal.timeout(15000)
              })
              const up = await upResp.json().catch(() => ({}))
              if (up.h) handle = up.h
            }
          }
        } catch {}

        // 2. Update WhatsApp Business Profile
        const profilePayload = {
          messaging_product: 'whatsapp',
          about: String(body.about || '100% Sri Lankan Herbal Beauty Care • Official Store').slice(0, 139),
          description: String(body.description || 'AM Soul Mate (Pvt) Ltd — 100% Sri Lankan Herbal Beauty Care. Official WhatsApp Store • Free Islandwide Cash on Delivery.').slice(0, 512),
          address: String(body.address || 'Addalachenai, Sri Lanka').slice(0, 256),
          email: String(body.email || 'amsoulmatesoap@gmail.com').slice(0, 128),
          websites: ['https://amsoulmate.com'],
          vertical: 'BEAUTY',
          ...(handle ? { profile_picture_handle: handle } : {})
        }
        const resp = await fetch(`https://graph.facebook.com/v22.0/${env.WA_PHONE_ID}/whatsapp_business_profile`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${env.WA_TOKEN}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(profilePayload),
          signal: AbortSignal.timeout(10000)
        })
        const data = await resp.json().catch(() => ({}))
        if (!resp.ok) return res.status(502).json({ error: data?.error?.message || `Meta HTTP ${resp.status}`, data })
        return res.status(200).json({ ok: true, logoUploaded: Boolean(handle), data })
      }

      if (action === 'list_templates') {
        const wabaId = env.WA_WABA_ID || '1218000497562210'
        if (!env.WA_TOKEN) return res.status(500).json({ error: 'WA_TOKEN not configured' })
        const r = await fetch(`https://graph.facebook.com/v22.0/${wabaId}/message_templates?fields=id,name,language,status,category&limit=100`, {
          headers: { Authorization: `Bearer ${env.WA_TOKEN}` },
          signal: AbortSignal.timeout(10000)
        })
        const data = await r.json().catch(() => ({}))
        if (!r.ok) return res.status(502).json({ error: data?.error?.message || `HTTP ${r.status}` })
        return res.status(200).json({ ok: true, templates: data.data || [] })
      }

      if (action === 'submit_default_templates') {
        const wabaId = env.WA_WABA_ID || '1218000497562210'
        const appId = env.WA_APP_ID || '904751525268288'
        if (!env.WA_TOKEN) return res.status(500).json({ error: 'WA_TOKEN not configured' })

        const exResp = await fetch(`https://graph.facebook.com/v22.0/${wabaId}/message_templates?fields=name,language,status&limit=100`, {
          headers: { Authorization: `Bearer ${env.WA_TOKEN}` },
          signal: AbortSignal.timeout(10000)
        })
        const exData = await exResp.json().catch(() => ({}))
        if (!exResp.ok) return res.status(502).json({ error: exData?.error?.message || `Meta list HTTP ${exResp.status}` })
        const existing = new Set((exData.data || []).map(t => `${t.name}:${t.language}`))

        // Upload header image handles from live storefront URLs via Meta Resumable Upload API
        const uploadHandle = async imageUrl => {
          const imgResp = await fetch(imageUrl, { signal: AbortSignal.timeout(10000) })
          if (!imgResp.ok) throw new Error(`Fetch ${imageUrl} HTTP ${imgResp.status}`)
          const bytes = Buffer.from(await imgResp.arrayBuffer())
          const initResp = await fetch(`https://graph.facebook.com/v22.0/${appId}/uploads?file_length=${bytes.length}&file_type=image/jpeg`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${env.WA_TOKEN}` },
            signal: AbortSignal.timeout(10000)
          })
          const init = await initResp.json().catch(() => ({}))
          if (!init.id) throw new Error(`Upload init failed: ${init?.error?.message || initResp.status}`)
          const upResp = await fetch(`https://graph.facebook.com/v22.0/${init.id}`, {
            method: 'POST',
            headers: { Authorization: `OAuth ${env.WA_TOKEN}`, file_offset: '0', 'Content-Type': 'application/octet-stream' },
            body: bytes,
            signal: AbortSignal.timeout(15000)
          })
          const up = await upResp.json().catch(() => ({}))
          if (!up.h) throw new Error(`Upload binary failed: ${up?.error?.message || upResp.status}`)
          return up.h
        }

        const [hBridal, hPinky, hBrand] = await Promise.all([
          uploadHandle('https://www.amsoulmate.com/images/bridal_combo_promo.jpg'),
          uploadHandle('https://www.amsoulmate.com/images/pinky_whitening_cream.jpg'),
          uploadHandle('https://www.amsoulmate.com/images/brand_welcome.jpg')
        ])
        const imgHdr = h => ({ type: 'HEADER', format: 'IMAGE', example: { header_handle: [h] } })

        const defs = [
          // 1. Order Confirmed (UTILITY)
          { name: 'asm_order_confirmed_v1', language: 'en', category: 'UTILITY', components: [{ type: 'BODY', text: 'Hi {{1}}, thank you for ordering from AM Soul Mate. Your order {{2}} for {{3}} (Total: {{4}}, Cash on Delivery) is confirmed. We will notify you as soon as your parcel is dispatched.', example: { body_text: [['Nimali', 'ASM-482910', '1x Bridal Combo', 'Rs. 9,799']] } }, { type: 'FOOTER', text: 'AM Soul Mate (Pvt) Ltd • Sri Lanka' }] },
          { name: 'asm_order_confirmed_si_v1', language: 'en', category: 'UTILITY', components: [{ type: 'BODY', text: 'ආයුබෝවන් {{1}}, AM Soul Mate වෙතින් ඇණවුම් කිරීම ගැන ස්තුතියි. ඔබේ {{2}} ඇණවුම ({{3}} — මුළු මුදල {{4}}, Cash on Delivery) තහවුරු වී ඇත. පාර්සලය යැවූ විගස ඔබට දැනුම් දෙනු ඇත.', example: { body_text: [['නිමාලි', 'ASM-482910', '1x Bridal Combo', 'Rs. 9,799']] } }, { type: 'FOOTER', text: 'AM Soul Mate (Pvt) Ltd • Sri Lanka' }] },
          { name: 'asm_order_confirmed_v1', language: 'ta', category: 'UTILITY', components: [{ type: 'BODY', text: 'வணக்கம் {{1}}, AM Soul Mate இல் ஆர்டர் செய்தமைக்கு நன்றி. உங்கள் ஆர்டர் {{2}} ({{3}} — மொத்த தொகை {{4}}, Cash on Delivery) உறுதி செய்யப்பட்டது. பார்சல் அனுப்பப்பட்டதும் உங்களுக்குத் தெரிவிப்போம்.', example: { body_text: [['கவிதா', 'ASM-482910', '1x Pinky Face Cream', 'Rs. 4,800']] } }, { type: 'FOOTER', text: 'AM Soul Mate (Pvt) Ltd • Sri Lanka' }] },
          // 2. Order Dispatched (UTILITY)
          { name: 'asm_order_dispatched_v1', language: 'en', category: 'UTILITY', components: [{ type: 'BODY', text: 'Hi {{1}}, good news! Your AM Soul Mate order {{2}} has been dispatched. Delivery note: {{3}}. Please keep {{4}} ready for Cash on Delivery within 1–3 working days.', example: { body_text: [['Nimali', 'ASM-482910', 'Islandwide Courier', 'Rs. 9,799']] } }, { type: 'FOOTER', text: 'AM Soul Mate (Pvt) Ltd • Sri Lanka' }] },
          { name: 'asm_order_dispatched_si_v1', language: 'en', category: 'UTILITY', components: [{ type: 'BODY', text: 'ආයුබෝවන් {{1}}, ඔබේ AM Soul Mate ඇණවුම ({{2}}) කුරියර් වෙත භාර දී ඇත. විස්තර: {{3}}. වැඩ කරන දින 1–3 ක් ඇතුළත ලැබෙන විට {{4}} සූදානම්ව තබාගන්න.', example: { body_text: [['නිමාලි', 'ASM-482910', 'Islandwide Courier', 'Rs. 9,799']] } }, { type: 'FOOTER', text: 'AM Soul Mate (Pvt) Ltd • Sri Lanka' }] },
          { name: 'asm_order_dispatched_v1', language: 'ta', category: 'UTILITY', components: [{ type: 'BODY', text: 'வணக்கம் {{1}}, உங்கள் AM Soul Mate ஆர்டர் {{2}} கூரியர் மூலம் அனுப்பப்பட்டுள்ளது. விவரம்: {{3}}. 1–3 வேலை நாட்களில் கிடைக்கும்போது {{4}} தயாராக வைத்திருக்கவும்.', example: { body_text: [['கவிதா', 'ASM-482910', 'Islandwide Courier', 'Rs. 4,800']] } }, { type: 'FOOTER', text: 'AM Soul Mate (Pvt) Ltd • Sri Lanka' }] },
          // 3. Gentle 48h Follow-up (MARKETING + Dynamic Image)
          { name: 'asm_gentle_followup_v1', language: 'en', category: 'MARKETING', components: [imgHdr(hBrand), { type: 'BODY', text: 'Hi {{1}} 🌸 Just checking in from AM Soul Mate! Would you like any more details about our {{2}} ({{3}} with FREE islandwide delivery & Cash on Delivery)? We are happy to help whenever you are ready.', example: { body_text: [['Nimali', 'Pinky Whitening Face Cream (40g)', 'Rs. 4,800']] } }, { type: 'FOOTER', text: 'Tap Stop Promotions anytime to opt out.' }, { type: 'BUTTONS', buttons: [{ type: 'QUICK_REPLY', text: 'Order Now' }, { type: 'QUICK_REPLY', text: 'Send Details' }, { type: 'QUICK_REPLY', text: 'Stop Promotions' }] }] },
          { name: 'asm_gentle_followup_si_v1', language: 'en', category: 'MARKETING', components: [imgHdr(hBrand), { type: 'BODY', text: 'ආයුබෝවන් {{1}} 🌸 AM Soul Mate වෙතින් කෙටි මතක් කිරීමක්! ඔබ විමසූ {{2}} ({{3}} • දිවයින පුරා නොමිලේ ඩිලිවරි සහ COD) ගැන තව විස්තර අවශ්‍යද? ඕනෑම වෙලාවක අපි උදව් කරන්න සූදානම්.', example: { body_text: [['නිමාලි', 'Pinky Whitening Face Cream (40g)', 'Rs. 4,800']] } }, { type: 'FOOTER', text: 'නැවැත්වීමට Stop Promotions ඔබන්න.' }, { type: 'BUTTONS', buttons: [{ type: 'QUICK_REPLY', text: 'ඇණවුම් කරන්න' }, { type: 'QUICK_REPLY', text: 'විස්තර එවන්න' }, { type: 'QUICK_REPLY', text: 'Stop Promotions' }] }] },
          { name: 'asm_gentle_followup_v1', language: 'ta', category: 'MARKETING', components: [imgHdr(hBrand), { type: 'BODY', text: 'வணக்கம் {{1}} 🌸 AM Soul Mate இலிருந்து அன்பான நினைவூட்டல்! நீங்கள் கேட்ட {{2}} ({{3}} • இலங்கை முழுவதும் இலவச டெலிவரி & COD) பற்றி மேலும் விவரங்கள் தேவையா? எப்போது வேண்டுமானாலும் உதவத் தயார்.', example: { body_text: [['கவிதா', 'Pinky Whitening Face Cream (40g)', 'Rs. 4,800']] } }, { type: 'FOOTER', text: 'நிறுத்த Stop Promotions அழுத்தவும்.' }, { type: 'BUTTONS', buttons: [{ type: 'QUICK_REPLY', text: 'ஆர்டர் செய்க' }, { type: 'QUICK_REPLY', text: 'விவரம் அனுப்புக' }, { type: 'QUICK_REPLY', text: 'Stop Promotions' }] }] },
          // 4. Bridal Combo Offer (MARKETING + Bridal Poster)
          { name: 'asm_bridal_offer_v1', language: 'en', category: 'MARKETING', components: [imgHdr(hBridal), { type: 'BODY', text: 'Hi {{1}} 🌸 Discover our complete 5-piece Sri Lankan Herbal Bridal Combo — Rs. 9,799 with a FREE Lip Balm and FREE islandwide Cash on Delivery! Tap below if you would like details or to reserve yours.', example: { body_text: [['Nimali']] } }, { type: 'FOOTER', text: 'AM Soul Mate • amsoulmate.com' }, { type: 'BUTTONS', buttons: [{ type: 'QUICK_REPLY', text: 'Order Bridal Combo' }, { type: 'QUICK_REPLY', text: 'Product Details' }, { type: 'QUICK_REPLY', text: 'Stop Promotions' }] }] },
          { name: 'asm_bridal_offer_si_v1', language: 'en', category: 'MARKETING', components: [imgHdr(hBridal), { type: 'BODY', text: 'ආයුබෝවන් {{1}} 🌸 අපේ සම්පූර්ණ ශ්‍රී ලාංකික හර්බල් Bridal Combo පැක් එක (Full-Size නිෂ්පාදන 5ක්) රු. 9,799යි — නොමිලේ Lip Balm එකක් සහ දිවයින පුරා නොමිලේ COD ඩිලිවරි සමඟ! විස්තර හෝ ඇණවුම් සඳහා පහත බොත්තම ඔබන්න.', example: { body_text: [['නිමාලි']] } }, { type: 'FOOTER', text: 'AM Soul Mate • amsoulmate.com' }, { type: 'BUTTONS', buttons: [{ type: 'QUICK_REPLY', text: 'ඇණවුම් කරන්න' }, { type: 'QUICK_REPLY', text: 'නිෂ්පාදන විස්තර' }, { type: 'QUICK_REPLY', text: 'Stop Promotions' }] }] },
          { name: 'asm_bridal_offer_v1', language: 'ta', category: 'MARKETING', components: [imgHdr(hBridal), { type: 'BODY', text: 'வணக்கம் {{1}} 🌸 எமது 5 முழு அளவு இயற்கை மூலிகை Bridal Combo தொகுப்பு Rs. 9,799 மட்டுமே — இலவச Lip Balm மற்றும் இலங்கை முழுவதும் இலவச COD டெலிவரியுடன்! விவரம் அல்லது ஆர்டருக்கு கீழே உள்ள பட்டனை அழுத்தவும்.', example: { body_text: [['கவிதா']] } }, { type: 'FOOTER', text: 'AM Soul Mate • amsoulmate.com' }, { type: 'BUTTONS', buttons: [{ type: 'QUICK_REPLY', text: 'ஆர்டர் செய்க' }, { type: 'QUICK_REPLY', text: 'தயாரிப்பு விவரம்' }, { type: 'QUICK_REPLY', text: 'Stop Promotions' }] }] },
          // 5. Pinky Cream Offer (MARKETING + Pinky Photo)
          { name: 'asm_pinky_cream_offer_v1', language: 'en', category: 'MARKETING', components: [imgHdr(hPinky), { type: 'BODY', text: 'Hi {{1}} 🌸 Meet our Master Whitening Pinky Face Cream (40g jar) — crafted with Sri Lankan herbal extracts & Kashmiri Saffron for a soft natural glow. Rs. 4,800 with FREE islandwide Cash on Delivery!', example: { body_text: [['Nimali']] } }, { type: 'FOOTER', text: 'AM Soul Mate • amsoulmate.com' }, { type: 'BUTTONS', buttons: [{ type: 'QUICK_REPLY', text: 'Order Pinky Cream' }, { type: 'QUICK_REPLY', text: 'How to Use' }, { type: 'QUICK_REPLY', text: 'Stop Promotions' }] }] },
          { name: 'asm_pinky_cream_offer_si_v1', language: 'en', category: 'MARKETING', components: [imgHdr(hPinky), { type: 'BODY', text: 'ආයුබෝවන් {{1}} 🌸 කුංකුම සහ නෙළුම් සාරය අඩංගු අපේ Master Whitening Pinky Face Cream (40g) එක රු. 4,800යි — දිවයින පුරා නොමිලේ ඩිලිවරි සහ Cash on Delivery සමඟ! විස්තර හෝ ඇණවුම් සඳහා පහත බොත්තම ඔබන්න.', example: { body_text: [['නිමාලි']] } }, { type: 'FOOTER', text: 'AM Soul Mate • amsoulmate.com' }, { type: 'BUTTONS', buttons: [{ type: 'QUICK_REPLY', text: 'ඇණවුම් කරන්න' }, { type: 'QUICK_REPLY', text: 'භාවිත කරන විදිහ' }, { type: 'QUICK_REPLY', text: 'Stop Promotions' }] }] },
          { name: 'asm_pinky_cream_offer_v1', language: 'ta', category: 'MARKETING', components: [imgHdr(hPinky), { type: 'BODY', text: 'வணக்கம் {{1}} 🌸 குங்குமப்பூ மற்றும் தாமரை சாறு நிறைந்த எமது Master Whitening Pinky Face Cream (40g) Rs. 4,800 மட்டுமே — இலங்கை முழுவதும் இலவச டெலிவரி மற்றும் Cash on Delivery உடன்! கீழே உள்ள பட்டனை அழுத்தவும்.', example: { body_text: [['கவிதா']] } }, { type: 'FOOTER', text: 'AM Soul Mate • amsoulmate.com' }, { type: 'BUTTONS', buttons: [{ type: 'QUICK_REPLY', text: 'ஆர்டர் செய்க' }, { type: 'QUICK_REPLY', text: 'பயன்படுத்தும் முறை' }, { type: 'QUICK_REPLY', text: 'Stop Promotions' }] }] },
          // 6. Delivery Feedback (MARKETING)
          { name: 'asm_delivery_feedback_v1', language: 'en', category: 'MARKETING', components: [{ type: 'BODY', text: 'Hi {{1}} 💕 Thank you for choosing AM Soul Mate! We hope you are enjoying your {{2}}. How has your experience been so far? We would love to hear from you.', example: { body_text: [['Nimali', 'Pinky Whitening Face Cream (40g)']] } }, { type: 'FOOTER', text: 'AM Soul Mate (Pvt) Ltd • Sri Lanka' }, { type: 'BUTTONS', buttons: [{ type: 'QUICK_REPLY', text: 'Loved It' }, { type: 'QUICK_REPLY', text: 'Need Support' }, { type: 'QUICK_REPLY', text: 'Stop Promotions' }] }] },
          { name: 'asm_delivery_feedback_si_v1', language: 'en', category: 'MARKETING', components: [{ type: 'BODY', text: 'ආයුබෝවන් {{1}} 💕 AM Soul Mate තෝරාගත්තාට බොහොම ස්තුතියි! ඔබේ {{2}} ගැන ඔබේ අදහස කොහොමද? ඔබේ ප්‍රතිචාරය අපට ගොඩක් වටිනවා.', example: { body_text: [['නිමාලි', 'Bridal Combo']] } }, { type: 'FOOTER', text: 'AM Soul Mate (Pvt) Ltd • Sri Lanka' }, { type: 'BUTTONS', buttons: [{ type: 'QUICK_REPLY', text: 'හරිම හොඳයි' }, { type: 'QUICK_REPLY', text: 'උදව් අවශ්‍යයි' }, { type: 'QUICK_REPLY', text: 'Stop Promotions' }] }] },
          { name: 'asm_delivery_feedback_v1', language: 'ta', category: 'MARKETING', components: [{ type: 'BODY', text: 'வணக்கம் {{1}} 💕 AM Soul Mate-ஐ தேர்ந்தெடுத்தமைக்கு மிக்க நன்றி! உங்கள் {{2}} பற்றிய உங்கள் அனுபவம் எப்படி உள்ளது? உங்கள் கருத்தை அறிய விரும்புகிறோம்.', example: { body_text: [['கவிதா', 'Pinky Face Cream']] } }, { type: 'FOOTER', text: 'AM Soul Mate (Pvt) Ltd • Sri Lanka' }, { type: 'BUTTONS', buttons: [{ type: 'QUICK_REPLY', text: 'மிகவும் நன்று' }, { type: 'QUICK_REPLY', text: 'உதவி தேவை' }, { type: 'QUICK_REPLY', text: 'Stop Promotions' }] }] }
        ]

        const results = []
        for (const tpl of defs) {
          const key = `${tpl.name}:${tpl.language}`
          if (existing.has(key)) { results.push({ key, status: 'ALREADY_EXISTS' }); continue }
          const r = await fetch(`https://graph.facebook.com/v22.0/${wabaId}/message_templates`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${env.WA_TOKEN}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(tpl),
            signal: AbortSignal.timeout(10000)
          })
          const d = await r.json().catch(() => ({}))
          results.push({ key, http: r.status, id: d.id || null, status: d.status || d?.error?.error_user_msg || d?.error?.message || 'ERROR' })
        }
        return res.status(200).json({ ok: true, results })
      }

      return res.status(400).json({ error: 'Unknown action' })
    }

    return res.status(405).end()
  } catch (err) {
    console.error('Inbox API error:', err?.message || 'unknown')
    return res.status(500).json({ error: err?.message || 'Server error' })
  }
}
