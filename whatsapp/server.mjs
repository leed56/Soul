import { createServer } from 'node:http'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { reply } from './flow.mjs'
import { answerClientQuestion } from './ai.mjs'

const e = process.env
for (const key of ['WA_APP_SECRET', 'WA_VERIFY_TOKEN', 'WA_QUEUE_SECRET', 'WA_PHONE_ID', 'WA_TOKEN'])
  if (!e[key]) throw Error('Missing ' + key)

const db = new DatabaseSync(join(homedir(), 'soulmate-wa.sqlite'))
db.exec(`
  CREATE TABLE IF NOT EXISTS chats(phone TEXT PRIMARY KEY, stage TEXT, lang TEXT, updated INTEGER);
  CREATE TABLE IF NOT EXISTS seen(id TEXT PRIMARY KEY, updated INTEGER);
  CREATE TABLE IF NOT EXISTS orders(phone TEXT PRIMARY KEY, lang TEXT, details TEXT, updated INTEGER);
`)

const eq = (a, b) => {
  const x = Buffer.from(a || ''), y = Buffer.from(b || '')
  return x.length === y.length && timingSafeEqual(x, y)
}

const saveChat = db.prepare('INSERT OR REPLACE INTO chats VALUES(?,?,?,?)')
const saveOrder = db.prepare('INSERT OR REPLACE INTO orders VALUES(?,?,?,?)')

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

async function processMessage(m, echo) {
  const phone = echo ? m.to : m.from
  const now = Date.now()
  if (!/^\d{7,15}$/.test(phone) || !m.id || !(Math.abs(now - Number(m.timestamp) * 1000) < 3600000)) return
  const state = db.prepare('SELECT * FROM chats WHERE phone=?').get(phone)

  // Coexistence protection: if owner replies manually on mobile, switch chat to manual immediately
  if (echo) {
    if (state && !['order', 'failed'].includes(state.stage)) saveChat.run(phone, 'manual', state.lang, now)
    return
  }

  let result = reply(state, m)
  if (!result || !db.prepare('INSERT OR IGNORE INTO seen VALUES(?,?)').run(m.id, now).changes) return

  // Handle smart FAQ / Gemini Q&A step with automatic human fallback
  if (result.needsAI) {
    const answer = await answerClientQuestion(result.question, result.lang, e.GEMINI_API_KEY)
    if (answer) {
      result = { stage: result.stage, lang: result.lang, text: answer, buttons: result.buttons }
    } else {
      result = {
        stage: 'manual',
        lang: result.lang,
        text: result.lang === 'si'
          ? 'අපේ කණ්ඩායම ඉක්මනින්ම ඔබට මෙහිදී පිළිතුරු දෙයි 💕'
          : 'Our beauty team will take it from here and reply to you shortly 💕'
      }
    }
  }

  saveChat.run(phone, result.stage, result.lang, now)
  if (result.stage === 'order' && result.orderDetails) {
    saveOrder.run(phone, result.lang, result.orderDetails, now)
  }
  if (!result.text) return

  try {
    const payload = buildWhatsAppPayload(phone, result.text, result.buttons)
    const resp = await fetch('https://graph.facebook.com/v27.0/' + e.WA_PHONE_ID + '/messages', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + e.WA_TOKEN, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000)
    })
    if (!resp.ok) throw Error('Meta API HTTP ' + resp.status)
  } catch {
    if (result.stage !== 'order') saveChat.run(phone, 'manual', result.lang, now)
    console.error('WhatsApp send failed. Check the queue and mobile inbox.')
  }
}

createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  const end = (code, data = '') => { res.writeHead(code); res.end(data) }
  try {
    const { pathname, searchParams: q } = new URL(req.url, 'http://localhost')
    if (pathname === '/queue' && req.method === 'GET') {
      if (!eq(req.headers.authorization, 'Bearer ' + e.WA_QUEUE_SECRET)) return end(403)
      res.setHeader('Content-Type', 'application/json')
      return end(200, JSON.stringify({
        chats: db.prepare("SELECT * FROM chats WHERE stage IN ('manual','order') ORDER BY updated DESC").all(),
        orders: db.prepare('SELECT * FROM orders ORDER BY updated DESC').all()
      }))
    }
    if (pathname !== '/webhook') return end(404)
    if (req.method === 'GET') {
      if (q.get('hub.mode') === 'subscribe' && eq(q.get('hub.verify_token'), e.WA_VERIFY_TOKEN))
        return end(200, q.get('hub.challenge'))
      return end(403)
    }
    if (req.method !== 'POST') return end(405)
    let buf = Buffer.alloc(0)
    for await (const part of req) {
      if (buf.length + part.length > 1048576) return end(413)
      buf = Buffer.concat([buf, part])
    }
    if (!eq(req.headers['x-hub-signature-256'], 'sha256=' + createHmac('sha256', e.WA_APP_SECRET).update(buf).digest('hex')))
      return end(403)
    db.prepare('DELETE FROM seen WHERE updated<?').run(Date.now() - 86400000)
    db.prepare('DELETE FROM chats WHERE updated<?').run(Date.now() - 30 * 86400000)
    for (const entry of JSON.parse(buf).entry || []) {
      for (const { value: v } of entry.changes || []) {
        if (v.metadata?.phone_number_id !== e.WA_PHONE_ID) continue
        for (const m of v.message_echoes || []) await processMessage(m, true)
        for (const m of v.messages || []) await processMessage(m, false)
      }
    }
    end(200)
  } catch {
    end(500)
  }
}).listen(Number(e.PORT || 3030), '127.0.0.1')
