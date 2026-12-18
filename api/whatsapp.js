import { createHmac, timingSafeEqual } from 'node:crypto'
import { reply, getButtons } from '../whatsapp/flow.mjs'
import { answerClientQuestion } from '../whatsapp/ai.mjs'

export const config = {
  api: {
    bodyParser: false
  }
}

// Warm-instance fallback store (for instant Test Number verification before attaching Supabase)
const memChats = new Map()
const memSeen = new Map()
const memOrders = new Map()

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

function cleanupMemory(now) {
  for (const [k, ts] of memSeen) if (now - ts > 86400000) memSeen.delete(k)
  for (const [k, v] of memChats) if (now - v.updated > 30 * 86400000) memChats.delete(k)
}

async function processMessage(m, echo, env) {
  const phone = echo ? m.to : m.from
  const now = Date.now()
  if (!/^\d{7,15}$/.test(phone) || !m.id || !(Math.abs(now - Number(m.timestamp) * 1000) < 3600000)) return

  const state = memChats.get(phone) || null

  // Coexistence protection: manual reply from mobile switches chat to manual immediately
  if (echo) {
    if (state && !['order', 'failed'].includes(state.stage)) {
      memChats.set(phone, { phone, stage: 'manual', lang: state.lang, updated: now })
    }
    return
  }

  if (memSeen.has(m.id)) return
  let result = reply(state, m)
  if (!result) return
  memSeen.set(m.id, now)

  // Smart FAQ / optional Gemini AI Q&A — auto-sync button language with AI reply script!
  if (result.needsAI) {
    const answer = await answerClientQuestion(result.question, result.lang, env.GEMINI_API_KEY)
    if (answer) {
      const finalLang = /[\u0d80-\u0dff]/u.test(answer) ? 'si' : result.lang
      result = { stage: result.stage, lang: finalLang, text: answer, buttons: getButtons(finalLang, result.buttons?.length === 2 ? 'order_only' : 'full') }
    } else {
      result = {
        stage: 'details',
        lang: result.lang,
        text: result.lang === 'si'
          ? 'අපේ කණ්ඩායම ඉක්මනින්ම ඔබට පිළිතුරු දෙයි 💕 ඒ අතරතුර බ්‍රයිඩල් පැක් (රු. 9,799 • නොමිලේ COD) ඇණවුම් කිරීමට පහත බොත්තම ඔබන්න!'
          : 'Our beauty team will reply to that shortly 💕 Meanwhile, tap below if you’d like to order the Bridal Pack (Rs. 9,799 • Free COD)!',
        buttons: result.buttons
      }
    }
  }

  memChats.set(phone, { phone, stage: result.stage, lang: result.lang, updated: now })
  if (result.stage === 'order' && result.orderDetails) {
    memOrders.set(phone, { phone, lang: result.lang, details: result.orderDetails, updated: now })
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
  } catch (err) {
    if (result.stage !== 'order') {
      memChats.set(phone, { phone, stage: 'manual', lang: result.lang, updated: now })
    }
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
    return res.status(200).json({
      chats: [...memChats.values()].filter(c => ['manual', 'order'].includes(c.stage)),
      orders: [...memOrders.values()]
    })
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

    cleanupMemory(Date.now())
    const body = JSON.parse(raw.toString('utf8'))
    for (const entry of body.entry || []) {
      for (const { value: v } of entry.changes || []) {
        if (v.metadata?.phone_number_id !== env.WA_PHONE_ID) continue
        for (const m of v.message_echoes || []) await processMessage(m, true, env)
        for (const m of v.messages || []) await processMessage(m, false, env)
      }
    }
    return res.status(200).end()
  } catch (err) {
    return res.status(err?.statusCode || 500).end()
  }
}
