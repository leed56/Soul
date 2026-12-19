// Zero-dependency Supabase REST persistence for AM Soul Mate 100% Cloud WhatsApp Inbox
// Falls back cleanly to in-memory Maps if SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not yet set.

const memChats = new Map()
const memMessages = new Map()
const memSeen = new Set()
const memOrders = []

function cfg(env = process.env) {
  const url = (env.SUPABASE_URL || '').replace(/\/+$/, '')
  const key = env.SUPABASE_SERVICE_ROLE_KEY || ''
  return url && key ? { url, key } : null
}

export function isDbConfigured(env = process.env) {
  return Boolean(cfg(env))
}

async function sb(path, { method = 'GET', body, prefer, env = process.env } = {}) {
  const c = cfg(env)
  if (!c) return null
  const headers = {
    apikey: c.key,
    Authorization: `Bearer ${c.key}`,
    'Content-Type': 'application/json'
  }
  if (prefer) headers.Prefer = prefer
  const resp = await fetch(`${c.url}/rest/v1/${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(8000)
  })
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '')
    throw new Error(`Supabase ${method} ${path} HTTP ${resp.status}: ${errText.slice(0, 200)}`)
  }
  if (resp.status === 204) return null
  const txt = await resp.text()
  return txt ? JSON.parse(txt) : null
}

export async function getChat(phone, env = process.env) {
  if (!cfg(env)) return memChats.get(phone) || null
  const rows = await sb(`soulmate_wa_chats?phone=eq.${encodeURIComponent(phone)}&limit=1`, { env })
  return rows?.[0] || null
}

export async function upsertChat(chat, env = process.env) {
  const row = {
    phone: chat.phone,
    customer_name: chat.customer_name || null,
    stage: chat.stage || 'details',
    lang: chat.lang || 'en',
    ai_paused: Boolean(chat.ai_paused),
    last_message: (chat.last_message || '').slice(0, 300),
    unread_count: Number(chat.unread_count || 0),
    updated_at: new Date().toISOString()
  }
  if (!cfg(env)) {
    memChats.set(row.phone, row)
    return row
  }
  await sb('soulmate_wa_chats?on_conflict=phone', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: row,
    env
  })
  return row
}

// Returns false if wa_message_id was already recorded (deduplication)
export async function recordMessage({ wa_message_id, phone, direction, sender, body }, env = process.env) {
  if (!cfg(env)) {
    if (wa_message_id && memSeen.has(wa_message_id)) return false
    if (wa_message_id) memSeen.add(wa_message_id)
    const list = memMessages.get(phone) || []
    list.push({
      id: Date.now() + Math.random(),
      wa_message_id: wa_message_id || null,
      phone,
      direction,
      sender,
      body,
      created_at: new Date().toISOString()
    })
    memMessages.set(phone, list.slice(-100))
    return true
  }
  const row = {
    wa_message_id: wa_message_id || null,
    phone,
    direction,
    sender,
    body
  }
  const inserted = await sb('soulmate_wa_messages?on_conflict=wa_message_id', {
    method: 'POST',
    prefer: 'resolution=ignore-duplicates,return=representation',
    body: row,
    env
  })
  if (wa_message_id && (!Array.isArray(inserted) || inserted.length === 0)) return false
  return true
}

export async function saveOrder({ phone, lang, details, product = 'Bridal Pack (Rs. 9,799)' }, env = process.env) {
  const row = { phone, lang: lang || 'en', product, details, status: 'new' }
  if (!cfg(env)) {
    memOrders.unshift({ id: Date.now(), ...row, created_at: new Date().toISOString() })
    return row
  }
  await sb('soulmate_wa_orders', { method: 'POST', prefer: 'return=minimal', body: row, env })
  return row
}

export async function listChats(env = process.env) {
  if (!cfg(env)) {
    return [...memChats.values()].sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''))
  }
  return (await sb('soulmate_wa_chats?select=*&order=updated_at.desc&limit=100', { env })) || []
}

export async function listMessages(phone, env = process.env) {
  if (!cfg(env)) return memMessages.get(phone) || []
  const rows = await sb(
    `soulmate_wa_messages?phone=eq.${encodeURIComponent(phone)}&select=*&order=created_at.asc&limit=150`,
    { env }
  )
  return rows || []
}

export async function markRead(phone, env = process.env) {
  if (!cfg(env)) {
    const c = memChats.get(phone)
    if (c) c.unread_count = 0
    return
  }
  await sb(`soulmate_wa_chats?phone=eq.${encodeURIComponent(phone)}`, {
    method: 'PATCH',
    prefer: 'return=minimal',
    body: { unread_count: 0 },
    env
  })
}

export async function setAiPaused(phone, ai_paused, env = process.env) {
  if (!cfg(env)) {
    const c = memChats.get(phone)
    if (c) c.ai_paused = Boolean(ai_paused)
    return
  }
  await sb(`soulmate_wa_chats?phone=eq.${encodeURIComponent(phone)}`, {
    method: 'PATCH',
    prefer: 'return=minimal',
    body: { ai_paused: Boolean(ai_paused), stage: ai_paused ? 'manual' : 'details' },
    env
  })
}

export async function listOrders(env = process.env) {
  if (!cfg(env)) return memOrders
  return (await sb('soulmate_wa_orders?select=*&order=created_at.desc&limit=100', { env })) || []
}

export async function updateOrderStatus(id, status, env = process.env) {
  if (!cfg(env)) {
    const o = memOrders.find(x => String(x.id) === String(id))
    if (o) o.status = status
    return
  }
  await sb(`soulmate_wa_orders?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    prefer: 'return=minimal',
    body: { status },
    env
  })
}
