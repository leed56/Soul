// Scheduled / Cron Follow-up Runner for AM Soul Mate WhatsApp Sales System
// Secured with CRON_SECRET or WA_QUEUE_SECRET / WA_VERIFY_TOKEN.
import { timingSafeEqual } from 'node:crypto'
import { evaluateFollowupEligibility, getFollowupMessage } from '../whatsapp/followups.mjs'
import {
  getChat,
  listCampaigns,
  listDueFollowups,
  getAutomationSettings,
  updateFollowup,
  recordMessage
} from '../whatsapp/store.mjs'

const eq = (a, b) => {
  const x = Buffer.from(a || '')
  const y = Buffer.from(b || '')
  return x.length === y.length && timingSafeEqual(x, y)
}

export default async function handler(req, res) {
  const env = process.env
  res.setHeader('Cache-Control', 'no-store')
  const expected = env.CRON_SECRET || env.WA_QUEUE_SECRET || env.WA_VERIFY_TOKEN
  if (!expected || !eq(req.headers.authorization || '', `Bearer ${expected}`)) {
    return res.status(401).json({ error: 'Unauthorized' })
  }

  try {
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
  } catch (err) {
    console.error('Followups runner error:', err?.message || 'unknown')
    return res.status(500).json({ error: err?.message || 'Server error' })
  }
}
