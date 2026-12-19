import { timingSafeEqual } from 'node:crypto'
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
  updateOrderStatus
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
      const [chats, orders] = await Promise.all([listChats(env), listOrders(env)])
      return res.status(200).json({ dbConnected: isDbConfigured(env), chats, orders })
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
          headers: {
            Authorization: `Bearer ${env.WA_TOKEN}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: phone,
            type: 'text',
            text: { body: text }
          }),
          signal: AbortSignal.timeout(8000)
        })
        const data = await resp.json().catch(() => ({}))
        if (!resp.ok) {
          return res.status(502).json({ error: data?.error?.message || `Meta API HTTP ${resp.status}` })
        }

        const existing = await getChat(phone, env)
        await upsertChat({
          phone,
          customer_name: existing?.customer_name || null,
          stage: 'manual',
          lang: existing?.lang || 'en',
          ai_paused: true,
          last_message: text,
          unread_count: 0
        }, env)
        await recordMessage({ phone, direction: 'out', sender: staffName, body: text }, env)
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
        if (!id || !['new', 'confirmed', 'dispatched', 'cancelled'].includes(status)) {
          return res.status(400).json({ error: 'Invalid order id or status' })
        }
        await updateOrderStatus(id, status, env)
        return res.status(200).json({ ok: true })
      }

      return res.status(400).json({ error: 'Unknown action' })
    }

    return res.status(405).end()
  } catch (err) {
    console.error('Inbox API error:', err?.message || 'unknown')
    return res.status(500).json({ error: err?.message || 'Server error' })
  }
}
