import { createHmac, timingSafeEqual } from 'node:crypto'
import { reply, getButtons, extractInput } from '../whatsapp/flow.mjs'
import { answerClientQuestion } from '../whatsapp/ai.mjs'
import { getChat, upsertChat, recordMessage, saveOrder, listChats, listOrders } from '../whatsapp/store.mjs'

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

function buildWhatsAppPayload(to, text, buttons) {
  if (Array.isArray(buttons) && buttons.length > 0 && buttons.length <= 3) {
    return {
      messaging_product: 'whatsapp',
      to,
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text },
        action: {
          buttons: buttons.map(b => ({
            type: 'reply',
            reply: { id: b.id, title: b.title.slice(0, 20) }
          }))
        }
      }
    }
  }
  return { messaging_product: 'whatsapp', to, type: 'text', text: { body: text } }
}

async function processMessage(m, echo, contactName, env) {
  const phone = echo ? m.to : m.from
  const now = Date.now()
  if (!/^\d{7,15}$/.test(phone) || !m.id || !(Math.abs(now - Number(m.timestamp) * 1000) < 3600000)) return

  const state = await getChat(phone, env)
  const { body } = extractInput(m)

  // Coexistence echo protection: manual reply from phone pauses AI automatically
  if (echo) {
    if (state) {
      await upsertChat({ ...state, stage: 'manual', ai_paused: true }, env)
    }
    return
  }

  // Ensure chat row exists before inserting message (FK constraint)
  const baseChat = {
    phone,
    customer_name: contactName || state?.customer_name || null,
    stage: state?.stage || 'details',
    lang: state?.lang || 'en',
    ai_paused: Boolean(state?.ai_paused),
    last_message: body || '[media]',
    unread_count: (state?.unread_count || 0) + 1
  }
  await upsertChat(baseChat, env)

  // Deduplicate by Meta message ID
  const isNew = await recordMessage(
    { wa_message_id: m.id, phone, direction: 'in', sender: 'customer', body: body || '[media]' },
    env
  )
  if (!isNew) return

  // If staff manually paused AI on this chat from Cloud Inbox, log incoming message & stay quiet
  if (baseChat.ai_paused) return

  let result = reply(state, m)
  if (!result) return

  // Smart FAQ / Gemini AI Q&A — auto-sync button language with AI reply script
  if (result.needsAI) {
    const answer = await answerClientQuestion(result.question, result.lang, env.GEMINI_API_KEY, result.product)
    if (answer) {
      const finalLang = /[\u0d80-\u0dff]/u.test(answer)
        ? 'si'
        : /[\u0b80-\u0bff]/u.test(answer)
          ? 'ta'
          : result.lang
      result = {
        stage: result.stage,
        lang: finalLang,
        product: result.product,
        productLabel: result.productLabel,
        text: answer,
        buttons: getButtons(finalLang, result.buttons?.length === 2 ? 'order_only' : 'full')
      }
    } else {
      const isPinky = result.product === 'pinky'
      const fallbackText = result.lang === 'si'
        ? (isPinky
          ? 'අපේ කණ්ඩායම ඉක්මනින්ම ඔබට පිළිතුරු දෙයි 💕 ඒ අතරතුර Master Pinky Face Cream (රු. 4,800 • නොමිලේ COD) ඇණවුම් කිරීමට පහත බොත්තම ඔබන්න!'
          : 'අපේ කණ්ඩායම ඉක්මනින්ම ඔබට පිළිතුරු දෙයි 💕 ඒ අතරතුර බ්‍රයිඩල් පැක් (රු. 9,799 • නොමිලේ COD) ඇණවුම් කිරීමට පහත බොත්තම ඔබන්න!')
        : result.lang === 'ta'
          ? (isPinky
            ? 'எங்கள் அழகு குழு விரைவில் பதிலளிக்கும் 💕 இதற்கிடையில் Master Pinky Face Cream (Rs. 4,800 • இலவச COD) ஆர்டர் செய்ய கீழே உள்ள பட்டனை அழுத்தவும்!'
            : 'எங்கள் அழகு குழு விரைவில் பதிலளிக்கும் 💕 இதற்கிடையில் Bridal Pack (Rs. 9,799 • இலவச COD) ஆர்டர் செய்ய கீழே உள்ள பட்டனை அழுத்தவும்!')
          : (isPinky
            ? 'Our beauty team will reply to that shortly 💕 Meanwhile, tap below if you’d like to order the Master Pinky Face Cream (Rs. 4,800 • Free COD)!'
            : 'Our beauty team will reply to that shortly 💕 Meanwhile, tap below if you’d like to order the Bridal Pack (Rs. 9,799 • Free COD)!')
      result = {
        stage: result.stage,
        lang: result.lang,
        product: result.product,
        productLabel: result.productLabel,
        text: fallbackText,
        buttons: result.buttons
      }
    }
  }

  await upsertChat({
    ...baseChat,
    stage: result.stage,
    lang: result.lang,
    ai_paused: result.stage === 'manual' || result.stage === 'optout' ? true : baseChat.ai_paused
  }, env)

  if (result.stage === 'order' && result.orderDetails) {
    await saveOrder({
      phone,
      lang: result.lang,
      details: result.orderDetails,
      product: result.productLabel || 'Bridal Pack (Rs. 9,799)'
    }, env)
  }
  if (!result.text) return

  try {
    const payload = buildWhatsAppPayload(phone, result.text, result.buttons)
    const resp = await fetch(`https://graph.facebook.com/v27.0/${env.WA_PHONE_ID}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.WA_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000)
    })
    if (!resp.ok) throw new Error(`Meta API HTTP ${resp.status}`)
    await recordMessage({ phone, direction: 'out', sender: 'ai', body: result.text }, env)
  } catch (err) {
    console.error('WhatsApp send failed:', err?.message || 'unknown error')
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
