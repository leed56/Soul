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
          phone,
          customer_name: customer_name || existing?.customer_name || null,
          stage: existing?.stage || interest,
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
          ai_paused: optedOut ? true : false
        }, env)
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

        if (mode === 'template' && !templateName) {
          return res.status(400).json({ error: 'Enter your approved Meta Template Name' })
        }
        if (mode === 'text_24h' && !textBody) {
          return res.status(400).json({ error: 'Enter a promo message to send' })
        }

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
          if (chat?.stage === 'optout') {
            skippedOptOut++
            continue
          }
          if (mode === 'text_24h') {
            const updatedMs = chat?.updated_at ? Date.parse(chat.updated_at) : 0
            if (!updatedMs || now - updatedMs > 23.5 * 3600 * 1000) {
              skippedWindow++
              continue
            }
          }

          let payload
          let logText
          if (mode === 'template') {
            const components = []
            if (headerImageUrl) {
              components.push({
                type: 'header',
                parameters: [{ type: 'image', image: { link: headerImageUrl } }]
              })
            }
            if (useNameVar) {
              components.push({
                type: 'body',
                parameters: [{ type: 'text', text: chat?.customer_name || 'Dear' }]
              })
            }
            payload = {
              messaging_product: 'whatsapp',
              to: phone,
              type: 'template',
              template: {
                name: templateName,
                language: { code: templateLang },
                ...(components.length ? { components } : {})
              }
            }
            logText = `[Template: ${templateName} (${templateLang})]`
          } else {
            const personalized = textBody.replace(/\{\{name\}\}/gi, chat?.customer_name || 'Dear')
            payload = {
              messaging_product: 'whatsapp',
              to: phone,
              type: 'text',
              text: { body: personalized }
            }
            logText = personalized
          }

          try {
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
            if (!resp.ok) {
              failed++
              if (errors.length < 5) errors.push(`${phone}: ${data?.error?.message || resp.status}`)
              continue
            }
            sent++
            await recordMessage({ phone, direction: 'out', sender: staffName, body: logText }, env)
          } catch (err) {
            failed++
            if (errors.length < 5) errors.push(`${phone}: ${err?.message || 'network error'}`)
          }
        }

        return res.status(200).json({ ok: true, sent, skippedOptOut, skippedWindow, failed, errors })
      }

      return res.status(400).json({ error: 'Unknown action' })
    }

    return res.status(405).end()
  } catch (err) {
    console.error('Inbox API error:', err?.message || 'unknown')
    return res.status(500).json({ error: err?.message || 'Server error' })
  }
}
