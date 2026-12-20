// Zero-dependency Supabase REST persistence for AM Soul Mate Cloud WhatsApp Sales System
// Preserves full backward compatibility with existing soulmate_wa_chats, soulmate_wa_messages, soulmate_wa_orders
// and falls back cleanly to in-memory Maps when SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are unset (e.g. unit tests).

import { DEFAULT_CAMPAIGNS, DEFAULT_KNOWLEDGE, DEFAULT_MEDIA, DEFAULT_SETTINGS } from './config.mjs'

const memChats = new Map()
const memMessages = new Map()
const memSeen = new Set()
const memOrders = []
const memCampaigns = new Map(DEFAULT_CAMPAIGNS.map(c => [c.id, { ...c }]))
const memKnowledge = new Map(Object.entries(DEFAULT_KNOWLEDGE).map(([k, v]) => [k, { ...v }]))
const memMedia = new Map(DEFAULT_MEDIA.map(m => [m.id, { ...m }]))
const memFollowups = []
const memSettings = new Map([['automation', { ...DEFAULT_SETTINGS }]])
const memEvents = []

export function resetMemoryStore() {
  memChats.clear()
  memMessages.clear()
  memSeen.clear()
  memOrders.length = 0
  memFollowups.length = 0
  memEvents.length = 0
}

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

// ==================== CHATS ====================
export async function getChat(phone, env = process.env) {
  if (!cfg(env)) return memChats.get(phone) || null
  const rows = await sb(`soulmate_wa_chats?phone=eq.${encodeURIComponent(phone)}&limit=1`, { env })
  return rows?.[0] || null
}

export async function upsertChat(chat, env = process.env) {
  const row = {
    phone: chat.phone,
    customer_name: chat.customer_name ?? null,
    stage: chat.stage || 'details',
    lang: chat.lang || 'en',
    ai_paused: Boolean(chat.ai_paused),
    last_message: String(chat.last_message || '').slice(0, 300),
    unread_count: Number(chat.unread_count || 0),
    updated_at: new Date().toISOString(),
    // New sales engine columns
    ...(chat.detected_language !== undefined ? { detected_language: chat.detected_language } : {}),
    ...(chat.preferred_language !== undefined ? { preferred_language: chat.preferred_language } : {}),
    ...(chat.preferred_script !== undefined ? { preferred_script: chat.preferred_script } : {}),
    ...(chat.language_confidence !== undefined ? { language_confidence: Number(chat.language_confidence) } : {}),
    ...(chat.communication_style !== undefined ? { communication_style: chat.communication_style } : {}),
    ...(chat.active_product_id !== undefined ? { active_product_id: chat.active_product_id } : {}),
    ...(chat.active_campaign_id !== undefined ? { active_campaign_id: chat.active_campaign_id } : {}),
    ...(chat.initial_ad_id !== undefined ? { initial_ad_id: chat.initial_ad_id } : {}),
    ...(chat.latest_ad_id !== undefined ? { latest_ad_id: chat.latest_ad_id } : {}),
    ...(chat.ctwa_clid !== undefined ? { ctwa_clid: chat.ctwa_clid } : {}),
    ...(chat.sales_stage !== undefined ? { sales_stage: chat.sales_stage } : {}),
    ...(chat.conversation_summary !== undefined ? { conversation_summary: chat.conversation_summary } : {}),
    ...(chat.draft_order !== undefined ? { draft_order: chat.draft_order } : {}),
    ...(chat.sent_media_categories !== undefined ? { sent_media_categories: chat.sent_media_categories } : {}),
    ...(chat.consent_marketing !== undefined ? { consent_marketing: Boolean(chat.consent_marketing) } : {}),
    ...(chat.opted_out !== undefined ? { opted_out: Boolean(chat.opted_out) } : {}),
    ...(chat.last_incoming_at !== undefined ? { last_incoming_at: chat.last_incoming_at } : {}),
    ...(chat.assigned_rep !== undefined ? { assigned_rep: chat.assigned_rep } : {}),
    ...(chat.handover_reason !== undefined ? { handover_reason: chat.handover_reason } : {})
  }
  if (!cfg(env)) {
    const prev = memChats.get(row.phone) || {}
    const merged = { ...prev, ...row }
    memChats.set(row.phone, merged)
    return merged
  }
  await sb('soulmate_wa_chats?on_conflict=phone', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: row,
    env
  })
  return row
}

export async function listChats(env = process.env) {
  if (!cfg(env)) {
    return [...memChats.values()].sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''))
  }
  return (await sb('soulmate_wa_chats?select=*&order=updated_at.desc&limit=150', { env })) || []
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
  const paused = Boolean(ai_paused)
  if (!cfg(env)) {
    const c = memChats.get(phone)
    if (c) {
      c.ai_paused = paused
      c.stage = paused ? 'manual' : 'details'
      c.sales_stage = paused ? 'HUMAN_HANDOVER' : 'ENGAGED'
    }
    return
  }
  await sb(`soulmate_wa_chats?phone=eq.${encodeURIComponent(phone)}`, {
    method: 'PATCH',
    prefer: 'return=minimal',
    body: { ai_paused: paused, stage: paused ? 'manual' : 'details', sales_stage: paused ? 'HUMAN_HANDOVER' : 'ENGAGED' },
    env
  })
}

// ==================== MESSAGES ====================
export async function recordMessage({ wa_message_id, phone, direction, sender, body, media_category = null, intent = null, ai_used = false, delivery_status = 'sent' }, env = process.env) {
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
      media_category,
      intent,
      ai_used: Boolean(ai_used),
      delivery_status,
      created_at: new Date().toISOString()
    })
    memMessages.set(phone, list.slice(-150))
    return true
  }
  const row = {
    wa_message_id: wa_message_id || null,
    phone,
    direction,
    sender,
    body,
    media_category,
    intent,
    ai_used: Boolean(ai_used),
    delivery_status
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

export async function updateMessageDeliveryStatus(waMessageId, status, env = process.env) {
  if (!waMessageId || !['sent', 'delivered', 'read', 'failed'].includes(status)) return
  if (!cfg(env)) {
    for (const list of memMessages.values()) {
      const m = list.find(x => x.wa_message_id === waMessageId)
      if (m) m.delivery_status = status
    }
    return
  }
  await sb(`soulmate_wa_messages?wa_message_id=eq.${encodeURIComponent(waMessageId)}`, {
    method: 'PATCH',
    prefer: 'return=minimal',
    body: { delivery_status: status },
    env
  })
}

export async function listMessages(phone, env = process.env) {
  if (!cfg(env)) return memMessages.get(phone) || []
  return (await sb(`soulmate_wa_messages?phone=eq.${encodeURIComponent(phone)}&select=*&order=created_at.asc&limit=150`, { env })) || []
}

// ==================== ORDERS (IDEMPOTENT) ====================
export async function saveOrder(order, env = process.env) {
  const row = {
    phone: order.phone,
    lang: order.lang || 'en',
    product: order.product || 'Bridal Combo (Rs. 9,799)',
    details: order.details || order.delivery_address || '',
    status: order.status || 'confirmed',
    order_ref: order.order_ref || `ASM-${Date.now().toString().slice(-6)}`,
    product_id: order.product_id || null,
    campaign_id: order.campaign_id || null,
    quantity: Number(order.quantity || 1),
    unit_price: Number(order.unit_price || 0),
    subtotal: Number(order.subtotal || 0),
    discount_amount: Number(order.discount_amount || 0),
    delivery_charge: Number(order.delivery_charge || 0),
    complimentary_gift: order.complimentary_gift || null,
    total_amount: Number(order.total_amount || 0),
    customer_name: order.customer_name || null,
    alt_phone: order.alt_phone || null,
    delivery_address: order.delivery_address || order.details || null,
    city: order.city || null,
    district: order.district || null,
    payment_method: order.payment_method || 'COD',
    notes: order.notes || null,
    attribution_ad_id: order.attribution_ad_id || null,
    ctwa_clid: order.ctwa_clid || null,
    idempotency_key: order.idempotency_key || null
  }
  if (!cfg(env)) {
    if (row.idempotency_key && memOrders.some(o => o.idempotency_key === row.idempotency_key)) {
      return { duplicate: true, order: memOrders.find(o => o.idempotency_key === row.idempotency_key) }
    }
    const created = { id: Date.now() + Math.floor(Math.random() * 1000), ...row, created_at: new Date().toISOString() }
    memOrders.unshift(created)
    return { duplicate: false, order: created }
  }
  const path = row.idempotency_key ? 'soulmate_wa_orders?on_conflict=idempotency_key' : 'soulmate_wa_orders'
  const prefer = row.idempotency_key ? 'resolution=ignore-duplicates,return=representation' : 'return=representation'
  const inserted = await sb(path, { method: 'POST', prefer, body: row, env })
  if (row.idempotency_key && (!Array.isArray(inserted) || inserted.length === 0)) {
    return { duplicate: true, order: row }
  }
  return { duplicate: false, order: inserted?.[0] || row }
}

export async function listOrders(env = process.env) {
  if (!cfg(env)) return memOrders
  return (await sb('soulmate_wa_orders?select=*&order=created_at.desc&limit=150', { env })) || []
}

export async function updateOrderStatus(id, status, env = process.env) {
  const valid = ['new', 'pending_confirmation', 'confirmed', 'packing', 'dispatched', 'delivered', 'cancelled', 'returned']
  if (!valid.includes(status)) throw new Error('Invalid order status')
  if (!cfg(env)) {
    const o = memOrders.find(x => String(x.id) === String(id))
    if (o) { o.status = status; o.updated_at = new Date().toISOString() }
    return
  }
  await sb(`soulmate_wa_orders?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    prefer: 'return=minimal',
    body: { status, updated_at: new Date().toISOString() },
    env
  })
}

// ==================== CAMPAIGNS, KNOWLEDGE, MEDIA, SETTINGS ====================
export async function listCampaigns(env = process.env) {
  if (!cfg(env)) return [...memCampaigns.values()]
  const rows = await sb('soulmate_wa_campaigns?select=*&order=id.asc', { env })
  return rows?.length ? rows : DEFAULT_CAMPAIGNS
}

export async function upsertCampaign(campaign, env = process.env) {
  const row = { ...campaign, updated_at: new Date().toISOString() }
  if (!cfg(env)) {
    memCampaigns.set(row.id, row)
    return row
  }
  await sb('soulmate_wa_campaigns?on_conflict=id', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: row,
    env
  })
  return row
}

export async function listKnowledge(env = process.env) {
  if (!cfg(env)) return Object.fromEntries(memKnowledge.entries())
  const rows = await sb('soulmate_wa_knowledge?select=*', { env })
  if (!rows?.length) return DEFAULT_KNOWLEDGE
  return Object.fromEntries(rows.map(r => [r.product_id, r]))
}

export async function upsertKnowledge(entry, env = process.env) {
  const row = { ...entry, updated_at: new Date().toISOString() }
  if (!cfg(env)) {
    memKnowledge.set(row.product_id, row)
    return row
  }
  await sb('soulmate_wa_knowledge?on_conflict=product_id', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: row,
    env
  })
  return row
}

export async function listMedia(env = process.env) {
  if (!cfg(env)) return [...memMedia.values()]
  const rows = await sb('soulmate_wa_media?select=*&order=id.asc', { env })
  return rows?.length ? rows : DEFAULT_MEDIA
}

export async function upsertMedia(item, env = process.env) {
  const row = { ...item, updated_at: new Date().toISOString() }
  if (!cfg(env)) {
    memMedia.set(row.id, row)
    return row
  }
  await sb('soulmate_wa_media?on_conflict=id', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: row,
    env
  })
  return row
}

export async function getAutomationSettings(env = process.env) {
  if (!cfg(env)) return { ...DEFAULT_SETTINGS, ...(memSettings.get('automation') || {}) }
  const rows = await sb('soulmate_wa_settings?key=eq.automation&limit=1', { env })
  return { ...DEFAULT_SETTINGS, ...(rows?.[0]?.value || {}) }
}

export async function saveAutomationSettings(value, env = process.env) {
  const merged = { ...DEFAULT_SETTINGS, ...(value || {}) }
  if (!cfg(env)) {
    memSettings.set('automation', merged)
    return merged
  }
  await sb('soulmate_wa_settings?on_conflict=key', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: { key: 'automation', value: merged, updated_at: new Date().toISOString() },
    env
  })
  return merged
}

// ==================== FOLLOW-UPS & ANALYTICS EVENTS ====================
export async function cancelPendingFollowups(phone, reason = 'customer_activity', env = process.env) {
  if (!cfg(env)) {
    for (const f of memFollowups) {
      if (f.phone === phone && f.status === 'pending') {
        f.status = 'cancelled'
        f.cancel_reason = reason
      }
    }
    return
  }
  await sb(`soulmate_wa_followups?phone=eq.${encodeURIComponent(phone)}&status=eq.pending`, {
    method: 'PATCH',
    prefer: 'return=minimal',
    body: { status: 'cancelled', cancel_reason: reason },
    env
  })
}

export async function scheduleFollowups(items = [], env = process.env) {
  if (!items.length) return
  if (!cfg(env)) {
    for (const it of items) memFollowups.push({ id: Date.now() + Math.random(), ...it, created_at: new Date().toISOString() })
    return
  }
  await sb('soulmate_wa_followups', { method: 'POST', prefer: 'return=minimal', body: items, env })
}

export async function listDueFollowups(nowIso = new Date().toISOString(), env = process.env) {
  if (!cfg(env)) {
    return memFollowups.filter(f => f.status === 'pending' && f.scheduled_for <= nowIso)
  }
  return (await sb(`soulmate_wa_followups?status=eq.pending&scheduled_for=lte.${encodeURIComponent(nowIso)}&order=scheduled_for.asc&limit=50`, { env })) || []
}

export async function updateFollowup(id, patch, env = process.env) {
  if (!cfg(env)) {
    const f = memFollowups.find(x => String(x.id) === String(id))
    if (f) Object.assign(f, patch)
    return
  }
  await sb(`soulmate_wa_followups?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    prefer: 'return=minimal',
    body: patch,
    env
  })
}

export async function recordEvent(ev, env = process.env) {
  const row = {
    phone: ev.phone || null,
    event_type: ev.event_type,
    product_id: ev.product_id || null,
    campaign_id: ev.campaign_id || null,
    ad_id: ev.ad_id || null,
    lang: ev.lang || null,
    meta: ev.meta || {}
  }
  if (!cfg(env)) {
    memEvents.push({ id: Date.now() + Math.random(), ...row, created_at: new Date().toISOString() })
    return
  }
  await sb('soulmate_wa_events', { method: 'POST', prefer: 'return=minimal', body: row, env }).catch(() => {})
}

export async function listEvents(limit = 300, env = process.env) {
  if (!cfg(env)) return memEvents.slice(-limit)
  return (await sb(`soulmate_wa_events?select=*&order=created_at.desc&limit=${limit}`, { env })) || []
}
