// AM Soul Mate — Automated Follow-up Scheduler & Meta WhatsApp Policy Guard
// Enforces Asia/Colombo quiet hours, 24h customer service window vs approved templates,
// and immediate cancellation on reply, purchase, opt-out, or human takeover.

import { DEFAULT_SETTINGS } from './config.mjs'

// Convert a Date to Sri Lanka local hour/minute (UTC+05:30 — no DST)
export function getSriLankaTimeParts(date = new Date()) {
  const slMs = date.getTime() + 5.5 * 3600 * 1000
  const d = new Date(slMs)
  return { hour: d.getUTCHours(), minute: d.getUTCMinutes(), minutesOfDay: d.getUTCHours() * 60 + d.getUTCMinutes() }
}

function parseHHMM(str, fallbackMinutes) {
  const m = String(str || '').match(/^(\d{1,2}):(\d{2})$/)
  if (!m) return fallbackMinutes
  return Number(m[1]) * 60 + Number(m[2])
}

// Push a scheduled timestamp outside Sri Lanka quiet hours (e.g., 22:00–07:30 -> next 07:35 SL time)
export function adjustForQuietHours(targetDate, settings = DEFAULT_SETTINGS) {
  const startMin = parseHHMM(settings.quiet_hours_start, 22 * 60)
  const endMin = parseHHMM(settings.quiet_hours_end, 7 * 60 + 30)
  const { minutesOfDay } = getSriLankaTimeParts(targetDate)

  const inQuiet = startMin > endMin
    ? (minutesOfDay >= startMin || minutesOfDay < endMin)
    : (minutesOfDay >= startMin && minutesOfDay < endMin)

  if (!inQuiet) return targetDate

  let addMin
  if (minutesOfDay >= startMin) {
    addMin = (24 * 60 - minutesOfDay) + endMin + 5
  } else {
    addMin = (endMin - minutesOfDay) + 5
  }
  return new Date(targetDate.getTime() + addMin * 60 * 1000)
}

export function buildFollowupPlan({ phone, campaignId, productId, lang, now = new Date(), settings = DEFAULT_SETTINGS }) {
  if (!settings.followup_enabled) return []
  const hours = Array.isArray(settings.followup_hours) ? settings.followup_hours : [2, 20, 48]
  const plan = []

  for (const h of hours) {
    const rawTime = new Date(now.getTime() + h * 3600 * 1000)
    const scheduled = adjustForQuietHours(rawTime, settings)
    const stepType = h <= 4 ? 'REMINDER_2H' : h <= 22 ? 'REMINDER_20H' : 'MARKETING_48H'
    plan.push({
      phone,
      campaign_id: campaignId || null,
      product_id: productId || null,
      step_type: stepType,
      scheduled_for: scheduled.toISOString(),
      status: 'pending',
      lang: lang || 'en',
      template_name: stepType === 'MARKETING_48H' ? (settings.approved_marketing_template || null) : null
    })
  }
  return plan
}

// Verify ALL Meta & business eligibility rules before sending a scheduled follow-up
export function evaluateFollowupEligibility({ followup, chat, campaign, settings = DEFAULT_SETTINGS, now = new Date() }) {
  if (!chat) return { allowed: false, reason: 'chat_not_found' }
  if (chat.opted_out || chat.sales_stage === 'OPTED_OUT' || chat.stage === 'optout') {
    return { allowed: false, reason: 'customer_opted_out' }
  }
  if (chat.ai_paused || chat.sales_stage === 'HUMAN_HANDOVER' || chat.stage === 'manual') {
    return { allowed: false, reason: 'human_takeover_active' }
  }
  if (['ORDER_CONFIRMED', 'DISPATCHED', 'DELIVERED', 'NOT_INTERESTED'].includes(chat.sales_stage) || chat.stage === 'order') {
    return { allowed: false, reason: 'order_already_completed_or_closed' }
  }
  if (campaign && (!campaign.active || !campaign.in_stock)) {
    return { allowed: false, reason: 'campaign_inactive_or_out_of_stock' }
  }

  // Check if customer already replied AFTER this follow-up was scheduled
  const lastInMs = chat.last_incoming_at ? Date.parse(chat.last_incoming_at) : 0
  const createdMs = followup.created_at ? Date.parse(followup.created_at) : 0
  if (lastInMs && createdMs && lastInMs > createdMs) {
    return { allowed: false, reason: 'customer_already_replied' }
  }

  // Check quiet hours
  const adjusted = adjustForQuietHours(now, settings)
  if (adjusted.getTime() > now.getTime()) {
    return { allowed: false, deferUntil: adjusted.toISOString(), reason: 'quiet_hours' }
  }

  // Meta WhatsApp 24-hour customer service window check (distinct from free-entry pricing window!)
  const within24h = lastInMs > 0 && (now.getTime() - lastInMs) < 23.5 * 3600 * 1000
  if (followup.step_type === 'MARKETING_48H' || !within24h) {
    if (!chat.consent_marketing) return { allowed: false, reason: 'no_marketing_consent' }
    const tpl = followup.template_name || settings.approved_marketing_template
    if (!tpl) return { allowed: false, reason: 'outside_24h_no_approved_template' }
    return { allowed: true, mode: 'template', templateName: tpl }
  }

  return { allowed: true, mode: 'session_text' }
}

export function getFollowupMessage({ stepType, productId, campaign, lang = 'en' }) {
  const isBridal = productId === 'BRIDAL_COMBO'
  const price = campaign?.selling_price ? `Rs. ${Number(campaign.selling_price).toLocaleString('en-US')}` : (isBridal ? 'Rs. 9,799' : 'Rs. 4,800')
  const name = isBridal ? 'Bridal Combo' : 'Pinky Whitening Face Cream (40g)'
  const gift = campaign?.complimentary_gift

  if (stepType === 'REMINDER_20H') {
    if (lang === 'si') {
      return `හෙලෝ dear! 🌸 ඔබේ ${name} (${price}${gift ? ` + නොමිලේ ${gift}` : ''} • නොමිලේ ඩිලිවරි) ගැන තවත් විස්තර අවශ්‍යද? ඇණවුම් කරන්න ඕන නම් ඔබේ නම සහ ලිපිනය මෙහි එවන්න 😊`
    }
    if (lang === 'ta') {
      return `வணக்கம் dear! 🌸 எமது ${name} (${price}${gift ? ` + இலவச ${gift}` : ''} • இலவச டெலிவரி) பற்றி மேலதிக தகவல் தேவையா? ஆர்டர் செய்ய உங்கள் பெயர் மற்றும் முகவரியை அனுப்புங்கள் 😊`
    }
    return `Hi dear! 🌸 Just checking in — would you like any more details about our ${name} (${price}${gift ? ` + FREE ${gift}` : ''} • FREE islandwide delivery)? Reply anytime if you'd like to reserve yours 😊`
  }

  if (lang === 'si') {
    return `හෙලෝ dear! 💕 ඔබ බලපු ${name} (${price} • නොමිලේ ඩිලිවරි) ගැන කිසියම් ප්‍රශ්නයක් තියෙනවද? අපි උදව් කරන්න සූදානම්! 🌸`
  }
  if (lang === 'ta') {
    return `வணக்கம் dear! 💕 நீங்கள் பார்த்த ${name} (${price} • இலவச டெலிவரி) பற்றி ஏதேனும் கேள்வி உள்ளதா? நாங்கள் உதவத் தயாராக இருக்கிறோம்! 🌸`
  }
  return `Hi dear! 💕 Still thinking about the ${name} (${price} • FREE islandwide delivery)? Happy to answer any questions whenever you're ready! 🌸`
}
