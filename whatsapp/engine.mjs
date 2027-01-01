// AM Soul Mate — Production-Ready Hybrid Multilingual WhatsApp Sales Engine
// Backend controls ALL prices, offers, stock, gifts, order math, media rules, and Meta compliance.
// Gemini handles informal/mixed-language semantic NLU & natural phrasing via validated JSON schema.

import { DEFAULT_CAMPAIGNS, DEFAULT_KNOWLEDGE, DEFAULT_MEDIA, DEFAULT_SETTINGS, CATALOG_QUICK_ITEMS, SYNONYM_DICTIONARY } from './config.mjs'
import { PRODUCTS as STOREFRONT_PRODUCTS } from '../products.js'
import { detectLanguageProfile, pickStyle, hasForeignScript, cleanSinhala } from './language.mjs'
import {
  classifyDeterministicIntents,
  extractCustomerDetails,
  extractQuantity,
  isPromptInjection,
  callGeminiStructured
} from './nlu.mjs'

const fmtLkr = n => `Rs. ${Number(n || 0).toLocaleString('en-US')}`

export function extractIncoming(m) {
  const btnId = m?.interactive?.button_reply?.id?.trim() || m?.interactive?.list_reply?.id?.trim() || ''
  const btnTitle = m?.interactive?.button_reply?.title?.trim() || m?.interactive?.list_reply?.title?.trim() || ''
  const text = m?.text?.body?.trim() || ''
  const referralAdId = m?.referral?.source_id ? String(m.referral.source_id).trim() : null
  const ctwaClid = m?.referral?.ctwa_clid ? String(m.referral.ctwa_clid).trim() : null
  const msgType = m?.type || (btnId ? 'interactive' : 'text')
  return { btnId, btnTitle, body: text || btnTitle, referralAdId, ctwaClid, msgType }
}

// Stable internal button IDs independent of displayed language (every title <= 20 chars for Meta API)
export function getActionButtons(mode, set = 'offer') {
  const isSi = mode === 'si'
  const isTa = mode === 'ta'

  if (set === 'new_products') {
    if (isSi) {
      return [
        { id: 'pick_catalog', title: 'නිෂ්පාදන බලන්න' },
        { id: 'act_human', title: 'කණ්ඩායම අමතන්න' }
      ]
    }
    if (isTa) {
      return [
        { id: 'pick_catalog', title: 'பொருட்களைப் பார்க்க' },
        { id: 'act_human', title: 'குழுவுடன் பேச' }
      ]
    }
    return [
      { id: 'pick_catalog', title: 'Browse catalogue' },
      { id: 'act_human', title: 'Chat with team' }
    ]
  }
  if (set === 'discovery') {
    if (isSi) {
      return [
        { id: 'pick_catalog', title: 'නිෂ්පාදන බලන්න' },
        { id: 'pick_pinky', title: 'Pinky Face Cream' },
        { id: 'pick_bridal', title: 'Bridal Combo' }
      ]
    }
    if (isTa) {
      return [
        { id: 'pick_catalog', title: 'பொருட்களைப் பார்க்க' },
        { id: 'pick_pinky', title: 'Pinky Face Cream' },
        { id: 'pick_bridal', title: 'Bridal Combo' }
      ]
    }
    return [
      { id: 'pick_catalog', title: 'Browse catalogue' },
      { id: 'pick_pinky', title: 'Pinky Face Cream' },
      { id: 'pick_bridal', title: 'Bridal Combo' }
    ]
  }
  if (set === 'welcome_picker') {
    if (isSi) {
      return [
        { id: 'pick_bridal', title: 'Bridal Combo' },
        { id: 'pick_pinky', title: 'Pinky Face Cream' },
        { id: 'pick_catalog', title: 'සියලු නිෂ්පාදන' }
      ]
    }
    if (isTa) {
      return [
        { id: 'pick_bridal', title: 'Bridal Combo' },
        { id: 'pick_pinky', title: 'Pinky Face Cream' },
        { id: 'pick_catalog', title: 'அனைத்து பொருட்கள்' }
      ]
    }
    return [
      { id: 'pick_bridal', title: 'Bridal Combo' },
      { id: 'pick_pinky', title: 'Pinky Face Cream' },
      { id: 'pick_catalog', title: 'Other Products' }
    ]
  }
  if (set === 'language') {
    return [
      { id: 'lang_en', title: 'English' },
      { id: 'lang_ta', title: 'தமிழ்' },
      { id: 'lang_si', title: 'සිංහල' }
    ]
  }
  if (set === 'order_confirm') {
    if (isSi) {
      return [
        { id: 'ord_confirm', title: 'ඇණවුම තහවුරු කරන්න' },
        { id: 'ord_edit', title: 'විස්තර වෙනස් කරන්න' },
        { id: 'ord_cancel', title: 'අවලංගු කරන්න' }
      ]
    }
    if (isTa) {
      return [
        { id: 'ord_confirm', title: 'ஆர்டர் உறுதி செய்க' },
        { id: 'ord_edit', title: 'விவரம் மாற்றுக' },
        { id: 'ord_cancel', title: 'ரத்து செய்க' }
      ]
    }
    return [
      { id: 'ord_confirm', title: 'Confirm order' },
      { id: 'ord_edit', title: 'Edit details' },
      { id: 'ord_cancel', title: 'Cancel order' }
    ]
  }
  if (set === 'order_only') {
    if (isSi) {
      return [
        { id: 'act_order', title: 'ඇණවුම් කරන්න' },
        { id: 'act_human', title: 'කණ්ඩායම අමතන්න' }
      ]
    }
    if (isTa) {
      return [
        { id: 'act_order', title: 'ஆர்டர் செய்க' },
        { id: 'act_human', title: 'குழுவுடன் பேச' }
      ]
    }
    return [
      { id: 'act_order', title: 'Order now' },
      { id: 'act_human', title: 'Chat with team' }
    ]
  }
  // Default 'offer' buttons: Product details | How to use | Order now
  if (isSi) {
    return [
      { id: 'act_details', title: 'නිෂ්පාදන විස්තර' },
      { id: 'act_usage', title: 'භාවිත කරන විදිහ' },
      { id: 'act_order', title: 'ඇණවුම් කරන්න' }
    ]
  }
  if (isTa) {
    return [
      { id: 'act_details', title: 'தயாரிப்பு விவரம்' },
      { id: 'act_usage', title: 'பயன்படுத்தும் முறை' },
      { id: 'act_order', title: 'ஆர்டர் செய்க' }
    ]
  }
  return [
    { id: 'act_details', title: 'Product details' },
    { id: 'act_usage', title: 'How to use' },
    { id: 'act_order', title: 'Order now' }
  ]
}

// Resolve campaign & product from Meta Ad referral, message text, or existing chat
export function resolveCampaign({ referralAdId, btnId = '', body, chat, campaigns = DEFAULT_CAMPAIGNS }) {
  const list = Array.isArray(campaigns) && campaigns.length ? campaigns : DEFAULT_CAMPAIGNS

  // 0. Explicit product picker button
  if (btnId === 'pick_bridal') {
    const bridal = list.find(c => c.product_id === 'BRIDAL_COMBO')
    if (bridal) return { campaign: bridal, source: 'button_pick' }
  }
  if (btnId === 'pick_pinky') {
    const pinky = list.find(c => c.product_id === 'PINKY_CREAM')
    if (pinky) return { campaign: pinky, source: 'button_pick' }
  }

  // 1. Exact Meta Ad ID referral match
  if (referralAdId) {
    const byAd = list.find(c => Array.isArray(c.ad_ids) && c.ad_ids.map(String).includes(String(referralAdId)))
    if (byAd) return { campaign: byAd, source: 'ad_referral' }
  }

  // 2. Explicit product mention in customer message (even if switching product!)
  const mentionsPinky = /\b(pinky|pink\s*cream|master\s*whitening|face\s*cream|4,?800)\b|පින්කි|பிங்கி/i.test(body || '')
  const mentionsBridal = /\b(bridal|combo|9,?799)\b|බ්‍රයිඩල්|பிரைடல்/i.test(body || '')

  if (mentionsPinky && !mentionsBridal) {
    const pinky = list.find(c => c.product_id === 'PINKY_CREAM')
    if (pinky) return { campaign: pinky, source: 'message_keyword' }
  }
  if (mentionsBridal) {
    const bridal = list.find(c => c.product_id === 'BRIDAL_COMBO')
    if (bridal) return { campaign: bridal, source: 'message_keyword' }
  }

  // 3. Existing conversation active product (supports BOTH campaigns AND any of the 22 website products!)
  const existingPid = chat?.active_product_id || (chat?.stage?.startsWith('pinky:') ? 'PINKY_CREAM' : null)
  if (existingPid) {
    const byExisting = list.find(c => c.product_id === existingPid)
    if (byExisting) return { campaign: byExisting, source: 'conversation_state' }
    const catProd = STOREFRONT_PRODUCTS.find(p => p.id === existingPid)
    if (catProd) {
      return {
        campaign: {
          id: `CATALOG_${catProd.id.toUpperCase()}`,
          name: catProd.name,
          product_id: catProd.id,
          selling_price: Number(catProd.price || 0),
          delivery_charge: 0,
          free_delivery: true,
          complimentary_gift: null,
          in_stock: true,
          cod_enabled: true,
          active: true,
          ai_enabled: true
        },
        source: 'conversation_state'
      }
    }
  }

  // 4. Default (not yet identified!)
  const fallback = list.find(c => c.product_id === 'BRIDAL_COMBO') || list[0]
  return { campaign: fallback, source: 'default' }
}

// Verified backend order total calculation — Gemini NEVER computes prices!
export function calculateOrderTotals(campaign, quantity = 1, discountAmount = 0) {
  const qty = Math.max(1, Math.min(20, Number(quantity) || 1))
  const unitPrice = Number(campaign?.selling_price || 0)
  const subtotal = unitPrice * qty
  const discount = Math.max(0, Math.min(subtotal, Number(discountAmount) || 0))
  const deliveryCharge = campaign?.free_delivery ? 0 : Number(campaign?.delivery_charge || 0)
  const totalAmount = subtotal - discount + deliveryCharge
  const complimentaryGift = campaign?.complimentary_gift || null
  return { quantity: qty, unitPrice, subtotal, discountAmount: discount, deliveryCharge, complimentaryGift, totalAmount }
}

// Select an un-sent, privacy-verified media asset for the requested category
export function selectMediaAsset({ productId, category, mediaLibrary = DEFAULT_MEDIA, sentCategories = [], settings = DEFAULT_SETTINGS }) {
  if (!settings.send_media_enabled || !category) return null
  if (Array.isArray(sentCategories) && sentCategories.includes(category)) return null
  const list = Array.isArray(mediaLibrary) && mediaLibrary.length ? mediaLibrary : DEFAULT_MEDIA
  const match = list.find(m =>
    m.active !== false &&
    m.redacted_verified !== false &&
    m.category === category &&
    (!productId || m.product_id === productId || category === 'FREE_LIP_BALM_IMAGE' || category === 'DISPATCH_PROOF')
  )
  return match || null
}

function buildFirstOfferText(campaign, mode) {
  const price = fmtLkr(campaign.selling_price)
  const gift = campaign.complimentary_gift
  const deliveryEn = campaign.free_delivery ? '🚚 FREE islandwide delivery' : `🚚 Delivery: ${fmtLkr(campaign.delivery_charge)}`
  const deliverySi = campaign.free_delivery ? '🚚 දිවයින පුරා නොමිලේ ඩිලිවරි' : `🚚 ඩිලිවරි ගාස්තුව: ${fmtLkr(campaign.delivery_charge)}`
  const deliverySinglish = campaign.free_delivery ? '🚚 Lankawa purama FREE delivery' : `🚚 Delivery: ${fmtLkr(campaign.delivery_charge)}`
  const deliveryTa = campaign.free_delivery ? '🚚 இலங்கை முழுவதும் இலவச டெலிவரி' : `🚚 டெலிவரி கட்டணம்: ${fmtLkr(campaign.delivery_charge)}`
  const deliveryTamilish = campaign.free_delivery ? '🚚 Sri Lanka full-a FREE delivery' : `🚚 Delivery: ${fmtLkr(campaign.delivery_charge)}`

  if (campaign.product_id === 'BRIDAL_COMBO') {
    return pickStyle(mode, {
      en: `Welcome to AM Soul Mate! 🌸\n\nDiscover our Bridal Combo skincare collection for your special day.\n\n💰 Price: ${price}\n${gift ? `🎁 FREE ${gift}\n` : ''}${deliveryEn}\n\nHow can we help you?`,
      si: `AM Soul Mate වෙත සාදරයෙන් පිළිගනිමු! 🌸\n\nඔබේ විශේෂ දිනය සඳහාම සැකසූ අපේ Bridal Combo හර්බල් සම සත්කාර පැක් එක.\n\n💰 මිල: ${price}\n${gift ? `🎁 නොමිලේ ${gift}\n` : ''}${deliverySi}\n\nඅපි ඔබට කොහොමද උදව් කරන්නේ?`,
      singlish: `AM Soul Mate ekata sadarayen piliganimu! 🌸\n\nObe special day ekata ape Bridal Combo herbal skincare pack eka.\n\n💰 Mila: ${price}\n${gift ? `🎁 FREE ${gift}\n` : ''}${deliverySinglish}\n\nOyata monawada danaganna one?`,
      ta: `AM Soul Mate-க்கு அன்புடன் வரவேற்கிறோம்! 🌸\n\nஉங்கள் விசேட நாளுக்கான எமது Bridal Combo மூலிகை சரும பராமரிப்புத் தொகுப்பு.\n\n💰 விலை: ${price}\n${gift ? `🎁 இலவச ${gift}\n` : ''}${deliveryTa}\n\nநாங்கள் உங்களுக்கு எவ்வாறு உதவலாம்?`,
      tamilish: `AM Soul Mate-ku anbudan varaverkirom! 🌸\n\nUnga special day-kana enga Bridal Combo herbal skincare pack.\n\n💰 Price: ${price}\n${gift ? `🎁 FREE ${gift}\n` : ''}${deliveryTamilish}\n\nUnga-ku enna details venum?`
    })
  }

  return pickStyle(mode, {
    en: `Welcome to AM Soul Mate! 🌸\n\nThank you for your interest in our Pinky Whitening Face Cream (40g).\n\n💰 Price: ${price}\n${gift ? `🎁 FREE ${gift}\n` : ''}${deliveryEn}\n\nWould you like to know more or place an order?`,
    si: `AM Soul Mate වෙත සාදරයෙන් පිළිගනිමු! 🌸\n\nඅපේ Pinky Whitening Face Cream (40g) ගැන විමසීම ගැන බොහොම ස්තුතියි.\n\n💰 මිල: ${price}\n${gift ? `🎁 නොමිලේ ${gift}\n` : ''}${deliverySi}\n\nතව විස්තර දැනගන්නද, නැත්නම් ඇණවුම් කරමුද?`,
    singlish: `AM Soul Mate ekata sadarayen piliganimu! 🌸\n\nApe Pinky Whitening Face Cream (40g) gana ahuwata bohoma sthuthiyi.\n\n💰 Mila: ${price}\n${gift ? `🎁 FREE ${gift}\n` : ''}${deliverySinglish}\n\nThawa wisthara danagannada, nathnam order ekak damuda?`,
    ta: `AM Soul Mate-க்கு அன்புடன் வரவேற்கிறோம்! 🌸\n\nஎமது Pinky Whitening Face Cream (40g) பற்றி கேட்டமைக்கு மிக்க நன்றி.\n\n💰 விலை: ${price}\n${gift ? `🎁 இலவச ${gift}\n` : ''}${deliveryTa}\n\nமேலும் விவரங்கள் வேண்டுமா அல்லது ஆர்டர் செய்யலாமா?`,
    tamilish: `AM Soul Mate-ku anbudan varaverkirom! 🌸\n\nEnga Pinky Whitening Face Cream (40g) pathi kettathukku romba nandri.\n\n💰 Price: ${price}\n${gift ? `🎁 FREE ${gift}\n` : ''}${deliveryTamilish}\n\nInnum details venuma illa order podalama?`
  })
}

function getOfferDisplayName(campaign) {
  if (campaign.product_id === 'BRIDAL_COMBO') return 'Bridal Combo'
  if (campaign.product_id === 'PINKY_CREAM') return 'Pinky Whitening Face Cream (40g)'
  return campaign.name || campaign.product_id
}

function buildOrderSummaryText({ draftRef, campaign, totals, draft, settings, mode }) {
  const prodName = getOfferDisplayName(campaign)
  const payment = (settings.cod_enabled && campaign.cod_enabled) ? (draft.payment_method || 'Cash on Delivery (COD)') : 'Bank Transfer'
  const deliveryLine = totals.deliveryCharge === 0 ? 'FREE' : fmtLkr(totals.deliveryCharge)
  const giftLine = totals.complimentaryGift || (mode === 'si' ? 'නැත' : mode === 'ta' ? 'இல்லை' : 'None')
  const addrDisplay = [draft.customer_name, draft.delivery_address, draft.city, draft.alt_phone ? `Alt: ${draft.alt_phone}` : null].filter(Boolean).join(', ')

  return pickStyle(mode, {
    en: `📋 Order Summary (${draftRef})\n\n• Product: ${prodName}\n• Quantity: ${totals.quantity}\n• Unit Price: ${fmtLkr(totals.unitPrice)}\n• Subtotal: ${fmtLkr(totals.subtotal)}\n• Delivery: ${deliveryLine}\n• Complimentary Gift: ${giftLine}\n• Final Payable: ${fmtLkr(totals.totalAmount)}\n• Payment: ${payment}\n• Delivery To: ${addrDisplay}\n\nPlease tap Confirm order below to place your order! 😊`,
    si: `📋 ඇණවුම් සාරාංශය (${draftRef})\n\n• නිෂ්පාදනය: ${prodName}\n• ප්‍රමාණය: ${totals.quantity}\n• ඒකක මිල: ${fmtLkr(totals.unitPrice)}\n• එකතුව: ${fmtLkr(totals.subtotal)}\n• ඩිලිවරි: ${totals.deliveryCharge === 0 ? 'නොමිලේ (FREE)' : fmtLkr(totals.deliveryCharge)}\n• නොමිලේ තෑග්ග: ${giftLine}\n• ගෙවිය යුතු මුළු මුදල: ${fmtLkr(totals.totalAmount)}\n• ගෙවීම් ක්‍රමය: ${payment}\n• ලිපිනය: ${addrDisplay}\n\nඇණවුම තහවුරු කිරීමට පහත බොත්තම ඔබන්න! 😊`,
    singlish: `📋 Order Summary (${draftRef})\n\n• Product: ${prodName}\n• Quantity: ${totals.quantity}\n• Unit Price: ${fmtLkr(totals.unitPrice)}\n• Subtotal: ${fmtLkr(totals.subtotal)}\n• Delivery: ${deliveryLine}\n• Free Gift: ${giftLine}\n• Total Payable: ${fmtLkr(totals.totalAmount)}\n• Payment: ${payment}\n• Delivery To: ${addrDisplay}\n\nOrder eka confirm karanna pahalata thiyena Confirm button eka obanna! 😊`,
    ta: `📋 ஆர்டர் சுருக்கம் (${draftRef})\n\n• தயாரிப்பு: ${prodName}\n• அளவு: ${totals.quantity}\n• ஒரு பொருள் விலை: ${fmtLkr(totals.unitPrice)}\n• கூட்டுத்தொகை: ${fmtLkr(totals.subtotal)}\n• டெலிவரி: ${totals.deliveryCharge === 0 ? 'இலவசம் (FREE)' : fmtLkr(totals.deliveryCharge)}\n• இலவச பரிசு: ${giftLine}\n• மொத்த தொகை: ${fmtLkr(totals.totalAmount)}\n• கட்டண முறை: ${payment}\n• முகவரி: ${addrDisplay}\n\nஆர்டரை உறுதி செய்ய கீழே உள்ள பட்டனை அழுத்தவும்! 😊`,
    tamilish: `📋 Order Summary (${draftRef})\n\n• Product: ${prodName}\n• Quantity: ${totals.quantity}\n• Unit Price: ${fmtLkr(totals.unitPrice)}\n• Subtotal: ${fmtLkr(totals.subtotal)}\n• Delivery: ${deliveryLine}\n• Free Gift: ${giftLine}\n• Final Total: ${fmtLkr(totals.totalAmount)}\n• Payment: ${payment}\n• Address: ${addrDisplay}\n\nOrder confirm panna keela irukkura Confirm button-a press pannunga! 😊`
  })
}

function buildMissingDetailsPrompt({ campaign, totals, draft, mode }) {
  const prodName = getOfferDisplayName(campaign)
  const missingName = !draft.customer_name
  const missingAddr = !draft.delivery_address

  if (!missingName && missingAddr) {
    return pickStyle(mode, {
      en: `Thank you ${draft.customer_name}! 😊 Please share your full delivery address & town/district so I can prepare your ${prodName} (${totals.quantity}x — ${fmtLkr(totals.totalAmount)}) summary.`,
      si: `ස්තුතියි ${draft.customer_name}! 😊 ඔබේ ${prodName} (${totals.quantity}x — ${fmtLkr(totals.totalAmount)}) ඇණවුම සඳහා නගරය ඇතුළු සම්පූර්ණ ලිපිනය එවන්න.`,
      singlish: `Thanks ${draft.customer_name}! 😊 Obe ${prodName} (${totals.quantity}x — ${fmtLkr(totals.totalAmount)}) order ekata town ekath ekka full delivery address eka ewanna.`,
      ta: `நன்றி ${draft.customer_name}! 😊 உங்கள் ${prodName} (${totals.quantity}x — ${fmtLkr(totals.totalAmount)}) ஆர்டருக்காக நகரம் உட்பட முழு முகவரியை அனுப்புங்கள்.`,
      tamilish: `Nandri ${draft.customer_name}! 😊 Unga ${prodName} (${totals.quantity}x — ${fmtLkr(totals.totalAmount)}) order-ku town oda full delivery address anuppunga.`
    })
  }

  return pickStyle(mode, {
    en: `Wonderful! 🌸 To prepare your ${prodName} order (${totals.quantity}x — ${fmtLkr(totals.totalAmount)}${totals.complimentaryGift ? ` + FREE ${totals.complimentaryGift}` : ''}), please send your:\n• Full Name\n• Full Delivery Address & Town/District\n• Alternative Phone (optional)\n\nin one message 👇`,
    si: `ඉතා හොඳයි! 🌸 ඔබේ ${prodName} ඇණවුම (${totals.quantity}x — ${fmtLkr(totals.totalAmount)}${totals.complimentaryGift ? ` + නොමිලේ ${totals.complimentaryGift}` : ''}) සූදානම් කිරීමට:\n• සම්පූර්ණ නම\n• නගරය/දිස්ත්‍රික්කය ඇතුළු සම්පූර්ණ ලිපිනය\n• අමතර දුරකථන අංකයක් (තිබේ නම්)\n\nඑකම පණිවිඩයකින් එවන්න 👇`,
    singlish: `Hari hondai! 🌸 Obe ${prodName} order eka (${totals.quantity}x — ${fmtLkr(totals.totalAmount)}${totals.complimentaryGift ? ` + FREE ${totals.complimentaryGift}` : ''}) danna:\n• Full Name\n• Town/District ekka Full Delivery Address\n• Backup Phone Number (thiyenawa nam)\n\neka message ekakin ewanna 👇`,
    ta: `மிக நன்று! 🌸 உங்கள் ${prodName} ஆர்டரை (${totals.quantity}x — ${fmtLkr(totals.totalAmount)}${totals.complimentaryGift ? ` + இலவச ${totals.complimentaryGift}` : ''}) பதிவு செய்ய:\n• முழுப் பெயர்\n• நகரம்/மாவட்டம் உட்பட முழு முகவரி\n• மாற்று தொலைபேசி எண் (இருந்தால்)\n\nஒரே செய்தியில் அனுப்புங்கள் 👇`,
    tamilish: `Super! 🌸 Unga ${prodName} order (${totals.quantity}x — ${fmtLkr(totals.totalAmount)}${totals.complimentaryGift ? ` + FREE ${totals.complimentaryGift}` : ''}) poda:\n• Full Name\n• Town/District oda Full Delivery Address\n• Alternative Phone (irundha)\n\nore message-la anuppunga 👇`
  })
}

// Fast Levenshtein edit distance for typo-tolerant Sri Lankan product search (e.g. "papya" -> "papaya", "jony" -> "honey")
function editDistance(a, b) {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]
    prev[0] = i
    for (let j = 1; j <= b.length; j++) {
      const temp = prev[j]
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + cost)
      diag = temp
    }
  }
  return prev[b.length]
}

const CATALOG_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'your', 'from', 'this', 'that', 'have', 'want', 'need', 'price', 'cost',
  'how', 'much', 'what', 'about', 'tell', 'send', 'give', 'please', 'pls', 'details', 'info', 'photo',
  'order', 'buy', 'can', 'you', 'soul', 'mate', 'herbal', 'natural', 'beauty', 'care', 'skin', 'face',
  'cream', 'soap', 'pack', 'combo', 'eka', 'ekak', 'kiyada', 'kyda', 'monada', 'thiyenawada', 'iruka',
  'enna', 'venum', 'ona', 'ganna', 'meka', 'ithu', 'product', 'products', 'items', 'item',
  'oily', 'dry', 'sensitive', 'acne', 'pimple', 'pimples', 'dark', 'spot', 'spots', 'glow', 'fair',
  'white', 'whitening', 'good', 'safe', 'best', 'use', 'apply', 'set', 'romba', 'irukku', 'thiyenne',
  'aaguma', 'enoda', 'mage', 'muna', 'tikak', 'wela', 'kaloth', 'hondada', 'hodaida', 'sister', 'wedding'
])

// Fuzzy search across ALL 22 live website products in products.js (handles typos like "papya", "papaya jony", "kumkumdi", "charcol")
export function findCatalogProduct(query, catalogProducts = STOREFRONT_PRODUCTS) {
  const raw = String(query || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').trim()
  if (!raw) return null
  const qTokens = raw.split(/\s+/).filter(t => t.length >= 3 && !CATALOG_STOPWORDS.has(t))
  if (!qTokens.length) return null

  let best = null
  let bestScore = 0

  for (const prod of (Array.isArray(catalogProducts) ? catalogProducts : STOREFRONT_PRODUCTS)) {
    // Skip Pinky Cream here since it has its own dedicated campaign flow
    if (prod.id === 'master-whitening-pinky') continue
    const hayTokens = `${prod.name} ${prod.subtitle || ''} ${prod.id.replace(/-/g, ' ')}`
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(t => t.length >= 3 && !CATALOG_STOPWORDS.has(t))

    let score = 0
    for (const qt of qTokens) {
      let tokenBest = 0
      for (const ht of hayTokens) {
        if (ht === qt) { tokenBest = Math.max(tokenBest, 10); break }
        if (ht.startsWith(qt) || qt.startsWith(ht)) { tokenBest = Math.max(tokenBest, 7); continue }
        const maxDist = qt.length >= 5 ? 2 : 1
        const d = editDistance(qt, ht)
        if (d <= maxDist) tokenBest = Math.max(tokenBest, d === 1 ? 6 : 4)
      }
      score += tokenBest
    }
    if (score > bestScore) {
      bestScore = score
      best = prod
    }
  }
  return bestScore >= 6 ? best : null
}

// Mandatory Outgoing Response Quality Gate (Section 15)
export function validateOutgoingResponse({ text, buttons, intents, mode, productId, activeCampaign }) {
  const issues = []
  if (!text || typeof text !== 'string' || text.trim().length < 5) {
    issues.push('empty_response')
  }
  if (text && hasForeignScript(text)) {
    issues.push('foreign_script_detected')
  }
  // Never promote Bridal Combo on a NEW_PRODUCTS_INQUIRY unless Bridal Combo is flagged as new
  if (intents.includes('NEW_PRODUCTS_INQUIRY') && /9,799|Bridal Combo/i.test(text || '')) {
    issues.push('unrelated_bridal_promo_on_new_products')
  }
  // Never send English-only text when customer clearly wrote in Sinhala/Tamil script
  if (mode === 'si' && text && !/[\u0d80-\u0dff]/u.test(text)) {
    issues.push('language_mismatch_expected_sinhala')
  }
  if (mode === 'ta' && text && !/[\u0b80-\u0bff]/u.test(text)) {
    issues.push('language_mismatch_expected_tamil')
  }
  // Button title length <= 20 chars (Meta API hard limit)
  if (Array.isArray(buttons)) {
    for (const b of buttons) {
      if (!b?.id || !b?.title || b.title.length > 20) issues.push(`invalid_button:${b?.id}`)
    }
  }
  // Unverified medical / guaranteed whitening guard
  if (/(guaranteed\s+whiten|100%\s+cure|permanent\s+skin\s+colour|dermatologically\s+tested)/i.test(text || '')) {
    issues.push('unverified_claim')
  }
  return { valid: issues.length === 0, issues }
}

/**
 * Process a single incoming WhatsApp message through the unified hybrid deterministic + Gemini engine.
 * Returns a structured execution plan + full AI observability debug trace for api/whatsapp.js & Admin Console.
 */
export async function processSalesTurn({
  message,
  chat = null,
  recentMessages = [],
  campaigns = DEFAULT_CAMPAIGNS,
  knowledgeMap = DEFAULT_KNOWLEDGE,
  mediaLibrary = DEFAULT_MEDIA,
  settings = DEFAULT_SETTINGS,
  catalogProducts = STOREFRONT_PRODUCTS,
  apiKey = process.env.GEMINI_API_KEY,
  geminiCaller = callGeminiStructured
}) {
  const startedAt = Date.now()
  const { btnId, body, referralAdId, ctwaClid, msgType } = extractIncoming(message)
  const phone = message?.from || chat?.phone || ''

  // 1. Explicit language selection (button OR typed request like "sinhala", "in sinhala", "sinhala walin", "tamil", "english")
  let explicitLang = btnId === 'lang_en' ? 'en' : btnId === 'lang_si' ? 'si' : btnId === 'lang_ta' ? 'ta' : null
  let isTypedLangSwitch = false
  if (!explicitLang && body) {
    if (/^(in\s+)?(sinhala|sinhalen|සිංහල|සිංහලෙන්)(\s+(please|pls|walin|kiyanne|kiyanna|ewanna|chat|reply))?[?!.\s]*$/i.test(body)) {
      explicitLang = 'si'
      isTypedLangSwitch = true
    } else if (/^(in\s+)?(tamil|thamizh|தமிழ்|தமிழில்)(\s+(please|pls|la|sollunga|anuppunga|chat|reply))?[?!.\s]*$/i.test(body)) {
      explicitLang = 'ta'
      isTypedLangSwitch = true
    } else if (/^(in\s+)?(english|eng)(\s+(please|pls|chat|reply))?[?!.\s]*$/i.test(body)) {
      explicitLang = 'en'
      isTypedLangSwitch = true
    }
  }
  const langProfile = detectLanguageProfile(body, chat || {}, explicitLang)
  const mode = langProfile.response_mode

  // 2. Resolve campaign & product (preserving initial_ad_id while allowing switching products!)
  const { campaign, source: productSource } = resolveCampaign({ referralAdId, btnId, body, chat, campaigns })
  const hasSelectedProduct = productSource !== 'default'
  const knowledge = knowledgeMap?.[campaign.product_id] || DEFAULT_KNOWLEDGE[campaign.product_id] || DEFAULT_KNOWLEDGE.BRIDAL_COMBO
  const currentStage = chat?.sales_stage || (chat?.stage === 'address' || chat?.stage === 'pinky:address' ? 'COLLECTING_ORDER_DETAILS' : chat?.stage === 'order' ? 'ORDER_CONFIRMED' : chat?.stage === 'manual' ? 'HUMAN_HANDOVER' : 'NEW_LEAD')
  const sentMedia = Array.isArray(chat?.sent_media_categories) ? [...chat.sent_media_categories] : []
  const draft = { ...(chat?.draft_order && typeof chat.draft_order === 'object' ? chat.draft_order : {}) }

  // Attribution preservation: never overwrite initial_ad_id once recorded
  const attribution = {
    initial_ad_id: chat?.initial_ad_id || referralAdId || null,
    latest_ad_id: referralAdId || chat?.latest_ad_id || null,
    ctwa_clid: ctwaClid || chat?.ctwa_clid || null,
    active_product_id: hasSelectedProduct ? campaign.product_id : (chat?.active_product_id || null),
    active_campaign_id: hasSelectedProduct ? campaign.id : (chat?.active_campaign_id || null)
  }

  // Helper to package every return consistently + run mandatory Response Quality Gate + Debug Trace
  const respond = ({
    text,
    buttons = null,
    media = null,
    nextStage = currentStage,
    intents = ['UNKNOWN'],
    aiUsed = false,
    responseSource = 'DETERMINISTIC',
    geminiModel = null,
    geminiError = null,
    handover = false,
    handoverReason = null,
    optedOut = false,
    createOrder = null,
    cancelFollowups = false,
    scheduleFollowups = false,
    updatedDraft = draft
  }) => {
    let finalText = text && /[\u0d80-\u0dff]/u.test(text) ? cleanSinhala(text) : text
    let finalButtons = buttons
    let validation = validateOutgoingResponse({
      text: finalText,
      buttons: finalButtons,
      intents,
      mode,
      productId: attribution.active_product_id,
      activeCampaign: campaign
    })

    // Self-heal if quality gate ever catches an issue (skip self-heal for intentional silent spam/opt-out!)
    if (!validation.valid && finalText !== null) {
      finalText = pickStyle(mode, {
        en: `Thank you for messaging AM Soul Mate 🌸 How can I help you today? You can ask about any product or browse ${settings.website_url}.`,
        si: `AM Soul Mate වෙත පණිවිඩයක් එවූවාට ස්තුතියි 🌸 අද ඔබට මොන නිෂ්පාදනය ගැනද දැනගන්න අවශ්‍ය? අපේ සියලු නිෂ්පාදන ${settings.website_url} හි ඇත.`,
        singlish: `AM Soul Mate ekata message kalata thanks 🌸 Ada oyata mona product eka ganada danaganna one? Ape products okkoma ${settings.website_url} eke balanna puluwan.`,
        ta: `AM Soul Mate-க்கு செய்தி அனுப்பியதற்கு நன்றி 🌸 இன்று எந்த தயாரிப்பு பற்றி தெரிந்துகொள்ள விரும்புகிறீர்கள்? எமது தயாரிப்புகள்: ${settings.website_url}.`,
        tamilish: `AM Soul Mate-ku message pannathukku thanks 🌸 Inniku entha product pathi therinjukkanum? Enga products ellam ${settings.website_url}-la paarkalam.`
      })
      finalButtons = getActionButtons(mode, 'discovery')
      validation = validateOutgoingResponse({ text: finalText, buttons: finalButtons, intents, mode, productId: attribution.active_product_id, activeCampaign: campaign })
    }

    if (media?.category && !sentMedia.includes(media.category)) sentMedia.push(media.category)
    const legacyStage = handover
      ? 'manual'
      : optedOut
        ? 'optout'
        : nextStage === 'ORDER_CONFIRMED'
          ? 'order'
          : nextStage === 'COLLECTING_ORDER_DETAILS'
            ? (campaign.product_id === 'PINKY_CREAM' ? 'pinky:address' : 'address')
            : (attribution.active_product_id === 'PINKY_CREAM' ? 'pinky:details' : 'details')

    return {
      text: finalText,
      buttons: finalButtons,
      media,
      intents,
      aiUsed,
      responseSource,
      handover,
      handoverReason,
      optedOut,
      createOrder,
      cancelFollowups,
      scheduleFollowups,
      validation,
      debugTrace: {
        timestamp: new Date().toISOString(),
        detected_language: langProfile.detected_language,
        preferred_script: langProfile.preferred_script,
        response_mode: mode,
        language_confidence: langProfile.language_confidence,
        intents,
        active_product_id: attribution.active_product_id,
        product_source: productSource,
        stage_before: currentStage,
        stage_after: nextStage,
        response_source: responseSource,
        gemini_model: geminiModel,
        gemini_error: geminiError,
        validation_passed: validation.valid,
        validation_issues: validation.issues,
        processing_ms: Date.now() - startedAt
      },
      chatPatch: {
        ...attribution,
        lang: langProfile.preferred_language || langProfile.detected_language,
        detected_language: langProfile.detected_language,
        preferred_language: langProfile.preferred_language,
        preferred_script: langProfile.preferred_script,
        language_confidence: langProfile.language_confidence,
        communication_style: langProfile.communication_style,
        stage: legacyStage,
        sales_stage: nextStage,
        ai_paused: handover || optedOut,
        opted_out: optedOut || Boolean(chat?.opted_out),
        consent_marketing: optedOut ? false : (chat?.consent_marketing !== false),
        draft_order: updatedDraft,
        sent_media_categories: sentMedia,
        handover_reason: handoverReason || chat?.handover_reason || null,
        last_incoming_at: new Date().toISOString()
      }
    }
  }

  // 3. Prompt-injection guard (never reveal prompts, never change prices)
  if (isPromptInjection(body)) {
    return respond({
      text: pickStyle(mode, {
        en: `I'm here to help with AM Soul Mate skincare products and orders 🌸 Our ${campaign.product_id === 'BRIDAL_COMBO' ? 'Bridal Combo is Rs. 9,799' : 'Pinky Whitening Face Cream (40g) is Rs. 4,800'} with ${campaign.free_delivery ? 'FREE islandwide delivery' : `delivery at ${fmtLkr(campaign.delivery_charge)}`}. How can I assist you today?`,
        si: `මම AM Soul Mate නිෂ්පාදන සහ ඇණවුම් සඳහා උදව් කිරීමට මෙහි ඉන්නවා 🌸 අද ඔබට කොහොමද උදව් කරන්නේ?`,
        ta: `AM Soul Mate தயாரிப்புகள் மற்றும் ஆர்டர்களுக்கு உதவ நான் இங்கே இருக்கிறேன் 🌸 இன்று உங்களுக்கு எப்படி உதவலாம்?`
      }),
      buttons: getActionButtons(mode, 'offer'),
      nextStage: 'ENGAGED',
      intents: ['UNKNOWN']
    })
  }

  // 3b. Incoming B2B / Page-Boost Spam Pitch Filter (never waste Gemini tokens or reply to spammers!)
  if (SYNONYM_DICTIONARY.spamPitch.test(body)) {
    return respond({
      text: null,
      handover: true,
      handoverReason: 'spam_or_b2b_pitch_filtered',
      nextStage: 'NOT_INTERESTED',
      intents: ['NOT_INTERESTED'],
      cancelFollowups: true
    })
  }

  // 4. Voice / audio / unsupported media message handling
  if (msgType === 'audio' || msgType === 'voice') {
    return respond({
      text: pickStyle(mode, {
        en: 'Thanks for your voice message! 💕 Our team will listen to it and reply shortly. If you prefer, you can also type your question or tap below!',
        si: 'ඔබේ හඬ පණිවිඩයට ස්තුතියි! 💕 අපේ කණ්ඩායම එයට සවන් දී ඉක්මනින්ම පිළිතුරු දෙයි.',
        ta: 'உங்கள் குரல் செய்திக்கு நன்றி! 💕 எங்கள் குழு அதைக் கேட்டு விரைவில் பதிலளிக்கும்.'
      }),
      handover: true,
      handoverReason: 'voice_message_received',
      nextStage: 'HUMAN_HANDOVER',
      intents: ['HUMAN_AGENT_REQUEST'],
      cancelFollowups: true
    })
  }

  // 5. Classify deterministic intents
  const intents = classifyDeterministicIntents(body, btnId, currentStage)

  // 6. Explicit UNSUBSCRIBE / STOP
  if (intents.includes('UNSUBSCRIBE')) {
    return respond({
      text: pickStyle(mode, {
        en: 'You have been unsubscribed from future AM Soul Mate messages. You can message us anytime if you ever need skincare help again 🌸',
        si: 'ඔබට ඉදිරියේදී පණිවිඩ එවීම නවතා දමන ලදී. ඔබට කවදා හෝ උදව්වක් අවශ්‍ය වුවහොත් නැවත පණිවිඩයක් එවන්න 🌸',
        ta: 'இனிவரும் செய்திகள் நிறுத்தப்பட்டுள்ளன. எதிர்காலத்தில் உதவி தேவைப்பட்டால் எப்போது வேண்டுமானாலும் செய்தி அனுப்பலாம் 🌸'
      }),
      optedOut: true,
      nextStage: 'OPTED_OUT',
      intents: ['UNSUBSCRIBE'],
      cancelFollowups: true
    })
  }

  // 7. ADVERSE REACTION — STOP sales immediately, advise medical attention, escalate to human!
  if (intents.includes('ADVERSE_REACTION')) {
    return respond({
      text: pickStyle(mode, {
        en: 'I am really sorry to hear you experienced discomfort 💛 Please stop using the product immediately and consult a qualified doctor or dermatologist. I am connecting you with our care team right now so they can assist you personally.',
        si: 'ඔබට ඇති වූ අපහසුතාව ගැන අපි කනගාටු වෙනවා 💛 කරුණාකර වහාම නිෂ්පාදනය භාවිතය නවතා සුදුසුකම් ලත් වෛද්‍යවරයෙකුගේ උපදෙස් ලබාගන්න. අපේ කණ්ඩායම දැන්ම ඔබව සම්බන්ධ කරගනු ඇත.',
        singlish: 'Oyata athi una apahasuthawa gana api godak kanagatu wenawa 💛 Karunakara wahaama product eka use karana eka nawathwala doctor kenekge upades ganna. Ape team eka danma oyawa contact karai.',
        ta: 'உங்களுக்கு ஏற்பட்ட அசௌகரியத்திற்கு மிகவும் வருந்துகிறோம் 💛 தயவுசெய்து தயாரிப்பைப் பயன்படுத்துவதை உடனடியாக நிறுத்திவிட்டு மருத்துவரை அணுகவும். எங்கள் குழு இப்போது உங்களைத் தொடர்பு கொள்ளும்.',
        tamilish: 'Unga-ku aana problem pathi romba varundhurom 💛 Please udane product use panratha stop pannittu doctor-a paarunga. Enga team ippo unga-la contact pannuvanga.'
      }),
      handover: true,
      handoverReason: 'adverse_reaction_reported',
      nextStage: 'HUMAN_HANDOVER',
      intents: ['ADVERSE_REACTION'],
      cancelFollowups: true
    })
  }

  // 8. COMPLAINT or explicit HUMAN AGENT REQUEST
  if (intents.includes('COMPLAINT') || intents.includes('HUMAN_AGENT_REQUEST')) {
    const reason = intents.includes('COMPLAINT') ? 'customer_complaint' : 'customer_requested_human'
    return respond({
      text: pickStyle(mode, {
        en: 'Of course! 💕 I am connecting you with our AM Soul Mate beauty team right now — a team member will reply to you here shortly.',
        si: 'හරි dear! 💕 අපේ AM Soul Mate කණ්ඩායමේ කෙනෙක් ඉක්මනින්ම ඔබට මෙහිදී පිළිතුරු දෙයි.',
        singlish: 'Hari dear! 💕 Ape AM Soul Mate team eke kenek ikmaninma oyata mehedi reply karai.',
        ta: 'நிச்சயமாக! 💕 எங்கள் AM Soul Mate குழுவினர் விரைவில் உங்களுக்கு இங்கு பதிலளிப்பார்கள்.',
        tamilish: 'Sure dear! 💕 Enga AM Soul Mate team member konja nerathula unga-ku inga reply pannuvanga.'
      }),
      handover: true,
      handoverReason: reason,
      nextStage: 'HUMAN_HANDOVER',
      intents,
      cancelFollowups: true
    })
  }

  // 9. NOT INTERESTED ("epa" / "venam" / "passe balamu") — stop sales sequence & clarify cleanly
  if (intents.includes('NOT_INTERESTED')) {
    const hasActiveOrder = currentStage === 'COLLECTING_ORDER_DETAILS' || currentStage === 'PENDING_CONFIRMATION' || currentStage === 'ORDER_CONFIRMED'
    return respond({
      text: hasActiveOrder
        ? pickStyle(mode, {
            en: 'No problem at all 😊 Would you like me to cancel your current order draft, or just pause here for now? (Reply STOP anytime if you prefer no future messages.)',
            si: 'කිසිම ප්‍රශ්නයක් නැහැ 😊 ඔබේ දැනට තියෙන ඇණවුම අවලංගු කරන්නද, නැත්නම් දැනට මෙතනින් නවත්වන්නද? (ඉදිරියේදී පණිවිඩ එපා නම් STOP එවන්න.)',
            singlish: 'Kisi prashnayak naha 😊 Obe dan thiyena order draft eka cancel karannada, nathnam danata methanin nawathwannada? (Future messages epa nam STOP ewanna.)',
            ta: 'பரவாயில்லை 😊 உங்கள் தற்போதைய ஆர்டரை ரத்து செய்ய வேண்டுமா அல்லது இப்போதைக்கு நிறுத்தலாமா? (இனி செய்திகள் வேண்டாம் என்றால் STOP அனுப்பவும்.)',
            tamilish: 'No problem 😊 Unga current order-a cancel pannanuma illa ippo-ku stop pannalama? (Future messages venam na STOP anuppunga.)'
          })
        : pickStyle(mode, {
            en: 'No problem at all 😊 Take your time! Feel free to message us anytime if you have questions later. (Reply STOP anytime to opt out of future messages.)',
            si: 'කිසිම ප්‍රශ්නයක් නැහැ 😊 ඔබේ පහසු වෙලාවක නැවත කතා කරන්න. (ඉදිරියේදී පණිවිඩ අවශ්‍ය නැත්නම් STOP එවන්න.)',
            singlish: 'Kisi prashnayak naha 😊 Passe one welawaka message karanna! (Future messages epa nam STOP ewanna.)',
            ta: 'பரவாயில்லை 😊 உங்களுக்கு நேரம் கிடைக்கும்போது எப்போது வேண்டுமானாலும் தொடர்பு கொள்ளுங்கள். (செய்திகள் வேண்டாம் என்றால் STOP அனுப்பவும்.)',
            tamilish: 'No problem 😊 Time eduthukkonga, eppo venalum message pannunga! (Future messages venam na STOP anuppunga.)'
          }),
      nextStage: 'NOT_INTERESTED',
      intents: ['NOT_INTERESTED'],
      cancelFollowups: true,
      updatedDraft: hasActiveOrder ? {} : draft
    })
  }

  // 10. Explicit Language Selection (button OR typed "sinhala" / "tamil" / "english") -> immediately switch & reply in THAT language!
  if (intents.includes('LANGUAGE_SELECTION') || isTypedLangSwitch) {
    if (hasSelectedProduct) {
      return respond({
        text: buildFirstOfferText(campaign, mode),
        buttons: getActionButtons(mode, 'offer'),
        nextStage: 'PRODUCT_PRESENTED',
        intents: ['LANGUAGE_SELECTION'],
        scheduleFollowups: true
      })
    }
    return respond({
      text: pickStyle(mode, {
        en: 'Sure! We will continue in English 🌸 How can I help you today? Pick a product below or type your question!',
        si: 'හරි dear! අපි සිංහලෙන් කතා කරමු 🌸 අද ඔබට මොන නිෂ්පාදනය ගැනද විස්තර අවශ්‍ය? පහත බොත්තමක් ඔබන්න හෝ ඔබේ ප්‍රශ්නය එවන්න!',
        ta: 'சரி dear! நாம் தமிழில் பேசலாம் 🌸 இன்று எந்த தயாரிப்பு பற்றி உங்களுக்கு உதவலாம்? கீழே உள்ள பட்டனை அழுத்தவும் அல்லது உங்கள் கேள்வியை அனுப்பவும்!'
      }),
      buttons: getActionButtons(mode, 'welcome_picker'),
      nextStage: 'LANGUAGE_DETECTED',
      intents: ['LANGUAGE_SELECTION']
    })
  }

  // 11. ORDER CONFIRMATION / EDIT / CANCEL during PENDING_CONFIRMATION
  if (intents.includes('ORDER_CONFIRMATION') && currentStage === 'PENDING_CONFIRMATION') {
    if (!campaign.in_stock) {
      return respond({
        text: pickStyle(mode, {
          en: `Sorry dear, ${campaign.name} is temporarily out of stock 😔 I've alerted our team to notify you as soon as fresh stock arrives.`,
          si: `කනගාටුයි dear, ${campaign.name} දැනට තොග අවසන් වී ඇත 😔 අලුත් තොග ආපු ගමන් අපේ කණ්ඩායම ඔබට දැනුම් දෙයි.`,
          ta: `மன்னிக்கவும் dear, ${campaign.name} தற்போது கையிருப்பில் இல்லை 😔 புதிய ஸ்டாக் வந்தவுடன் எங்கள் குழு உங்களுக்குத் தெரிவிக்கும்.`
        }),
        handover: true,
        handoverReason: 'out_of_stock',
        nextStage: 'HUMAN_HANDOVER',
        intents: ['ORDER_CONFIRMATION'],
        cancelFollowups: true
      })
    }
    const totals = calculateOrderTotals(campaign, draft.quantity || 1, draft.discount_amount || 0)
    const orderRef = draft.order_ref || `ASM-${Date.now().toString().slice(-6)}`
    const idempotencyKey = `${phone}:${campaign.product_id}:${orderRef}`
    const payment = (settings.cod_enabled && campaign.cod_enabled) ? (draft.payment_method || 'COD') : 'BANK_TRANSFER'
    const detailsText = [draft.customer_name, draft.delivery_address, draft.city, draft.alt_phone ? `Alt: ${draft.alt_phone}` : null].filter(Boolean).join(', ')

    const confirmedName = getOfferDisplayName(campaign)
    return respond({
      text: pickStyle(mode, {
        en: `Thank you! 💕 Your order *${orderRef}* for ${totals.quantity}x ${confirmedName} (${fmtLkr(totals.totalAmount)}${totals.complimentaryGift ? ` + FREE ${totals.complimentaryGift}` : ''}) is confirmed! Our team will verify and update you on dispatch shortly 🚚`,
        si: `බොහොම ස්තුතියි! 💕 ඔබේ *${orderRef}* ඇණවුම (${totals.quantity}x ${confirmedName} — ${fmtLkr(totals.totalAmount)}) තහවුරු වුණා! අපේ කණ්ඩායම භාණ්ඩ යැවීම ගැන ඉක්මනින්ම මෙහිදී දැනුම් දෙයි 🚚`,
        singlish: `Bohoma sthuthiyi! 💕 Obe *${orderRef}* order eka (${totals.quantity}x ${confirmedName} — ${fmtLkr(totals.totalAmount)}) confirm una! Ape team eka dispatch details ikmaninma mehedi ewai 🚚`,
        ta: `மிக்க நன்றி! 💕 உங்கள் *${orderRef}* ஆர்டர் (${totals.quantity}x ${confirmedName} — ${fmtLkr(totals.totalAmount)}) உறுதி செய்யப்பட்டது! எங்கள் குழு அனுப்பும் விவரங்களை விரைவில் இங்கு தெரிவிக்கும் 🚚`,
        tamilish: `Romba nandri! 💕 Unga *${orderRef}* order (${totals.quantity}x ${confirmedName} — ${fmtLkr(totals.totalAmount)}) confirm aayiduchu! Enga team dispatch details seekiram inga anuppuvanga 🚚`
      }),
      nextStage: 'ORDER_CONFIRMED',
      intents: ['ORDER_CONFIRMATION'],
      cancelFollowups: true,
      updatedDraft: {},
      createOrder: {
        order_ref: orderRef,
        idempotency_key: idempotencyKey,
        phone,
        lang: langProfile.preferred_language || langProfile.detected_language,
        product: `${confirmedName} (${fmtLkr(totals.totalAmount)})`,
        product_id: campaign.product_id,
        campaign_id: campaign.id,
        quantity: totals.quantity,
        unit_price: totals.unitPrice,
        subtotal: totals.subtotal,
        discount_amount: totals.discountAmount,
        delivery_charge: totals.deliveryCharge,
        complimentary_gift: totals.complimentaryGift,
        total_amount: totals.totalAmount,
        customer_name: draft.customer_name || chat?.customer_name || null,
        alt_phone: draft.alt_phone || null,
        delivery_address: draft.delivery_address || detailsText,
        city: draft.city || null,
        district: draft.district || null,
        payment_method: payment,
        details: detailsText,
        attribution_ad_id: attribution.initial_ad_id,
        ctwa_clid: attribution.ctwa_clid,
        status: 'confirmed'
      }
    })
  }

  if (intents.includes('ORDER_MODIFICATION')) {
    return respond({
      text: pickStyle(mode, {
        en: 'Sure! Please send your updated name, delivery address, or quantity in one message and I will update your order summary 😊',
        si: 'හරි dear! වෙනස් කරන්න ඕන නම, ලිපිනය හෝ ප්‍රමාණය එකම පණිවිඩයකින් එවන්න — මම ඇණවුම් සාරාංශය යාවත්කාලීන කරන්නම් 😊',
        singlish: 'Hari dear! Wenas karanna one nama, address eka ho quantity eka eka message ekakin ewanna 😊',
        ta: 'சரி dear! மாற்ற வேண்டிய பெயர், முகவரி அல்லது அளவை ஒரே செய்தியில் அனுப்புங்கள் — உடனே புதுப்பித்துத் தருகிறேன் 😊',
        tamilish: 'Sari dear! Maatha vendiya name, address illa quantity ore message-la anuppunga — update panniduren 😊'
      }),
      nextStage: 'COLLECTING_ORDER_DETAILS',
      intents: ['ORDER_MODIFICATION']
    })
  }

  if (intents.includes('ORDER_CANCELLATION')) {
    return respond({
      text: pickStyle(mode, {
        en: 'Your draft order has been cancelled 😊 Let me know anytime if you have questions or want to order later!',
        si: 'ඔබේ ඇණවුම් කෙටුම්පත අවලංගු කළා 😊 පසුව ඇණවුම් කිරීමට අවශ්‍ය නම් ඕනෑම වෙලාවක පණිවිඩයක් එවන්න!',
        singlish: 'Obe order draft eka cancel kala 😊 Passe one welawaka kiyanna!',
        ta: 'உங்கள் ஆர்டர் ரத்து செய்யப்பட்டது 😊 பின்னர் எப்போது வேண்டுமானாலும் தொடர்பு கொள்ளுங்கள்!',
        tamilish: 'Unga order draft cancel panniyachu 😊 Apram eppo venalum message pannunga!'
      }),
      nextStage: 'ENGAGED',
      intents: ['ORDER_CANCELLATION'],
      cancelFollowups: true,
      updatedDraft: {}
    })
  }

  // 12. ORDER TRACKING
  if (intents.includes('ORDER_TRACKING')) {
    return respond({
      text: pickStyle(mode, {
        en: 'Let me check your parcel status right away! 📦 Our dispatch team is looking up your tracking details and will update you right here shortly.',
        si: 'ඔබේ පාර්සල් එකේ විස්තර දැන්ම පරීක්ෂා කරලා දෙන්නම්! 📦 අපේ කණ්ඩායම tracking විස්තර ඉක්මනින්ම මෙහි එවයි.',
        singlish: 'Obe parcel eke details danma check karala dennam! 📦 Ape team eka tracking details ikmaninma ewai.',
        ta: 'உங்கள் பார்சல் நிலையை உடனே சரிபார்க்கிறேன்! 📦 எங்கள் குழு tracking விவரங்களை விரைவில் இங்கு அனுப்பும்.',
        tamilish: 'Unga parcel status-a ippo check panren! 📦 Enga team tracking details seekiram inga anuppuvanga.'
      }),
      handover: true,
      handoverReason: 'order_tracking_request',
      nextStage: 'HUMAN_HANDOVER',
      intents: ['ORDER_TRACKING'],
      cancelFollowups: true
    })
  }

  // 13. Out-of-stock guard for purchase intent
  if (!campaign.in_stock && (intents.includes('PURCHASE_INTENT') || intents.includes('PROVIDE_CUSTOMER_DETAILS'))) {
    return respond({
      text: pickStyle(mode, {
        en: `Sorry dear, ${campaign.product_id === 'BRIDAL_COMBO' ? 'Bridal Combo' : 'Pinky Whitening Face Cream (40g)'} is currently out of stock 😔 Would you like our team to notify you as soon as it is restocked?`,
        si: `කනගාටුයි dear, මෙම නිෂ්පාදනය දැනට තොග අවසන් වී ඇත 😔 අලුත් තොග ආපු ගමන් ඔබට දැනුම් දෙන්නද?`,
        ta: `மன்னிக்கவும் dear, இந்த தயாரிப்பு தற்போது கையிருப்பில் இல்லை 😔 மீண்டும் ஸ்டாக் வந்தவுடன் உங்களுக்குத் தெரிவிக்கட்டுமா?`
      }),
      buttons: getActionButtons(mode, 'order_only'),
      nextStage: 'ENGAGED',
      intents,
      cancelFollowups: true
    })
  }

  // 13.5. BRAND-NEW META AD CLICK OR PREFILLED "INTERESTED IN ORDERING ... SEND DETAILS" STARTER
  // Runs BEFORE checkout so a new ad lead ("Hi 😍 I am interested in ordering the Rs. 9,799 Bridal Pack. Can you send me the details?")
  // ALWAYS gets the full Product Photo + Offer + 3 Buttons instead of jumping straight into address collection!
  const isPrefilledAdDetailsAsk =
    currentStage === 'NEW_LEAD' &&
    (productSource === 'message_keyword' || productSource === 'ad_referral') &&
    /(interested\s+in\s+ordering.*details?|send\s+(me\s+)?(the\s+)?details?|want\s+to\s+order.*details?|විස්තර\s*එවන්න|விவரங்கள்\s*அனுப்ப)/i.test(body)

  if ((productSource === 'ad_referral' && (currentStage === 'NEW_LEAD' || referralAdId !== chat?.latest_ad_id)) || isPrefilledAdDetailsAsk) {
    const mediaCat = campaign.product_id === 'PINKY_CREAM' ? 'PINKY_ACTUAL_PRODUCT_PHOTO' : 'BRIDAL_PROMOTIONAL_IMAGE'
    const headerMedia = selectMediaAsset({ productId: campaign.product_id, category: mediaCat, mediaLibrary, sentCategories: sentMedia, settings })
    return respond({
      text: buildFirstOfferText(campaign, mode),
      buttons: getActionButtons(mode, 'offer'),
      media: headerMedia,
      nextStage: 'PRODUCT_PRESENTED',
      intents: ['PRODUCT_INQUIRY'],
      scheduleFollowups: true
    })
  }

  // 14. CHECKOUT: Customer providing delivery details OR expressing purchase intent / quantity
  const extractedQty = extractQuantity(body, currentStage)
  const extractedDetails = extractCustomerDetails(body, phone)

  if (intents.includes('PROVIDE_CUSTOMER_DETAILS') || (['COLLECTING_ORDER_DETAILS', 'HOT_LEAD'].includes(currentStage) && extractedDetails)) {
    const mergedDraft = {
      ...draft,
      product_id: campaign.product_id,
      quantity: extractedQty || draft.quantity || 1,
      customer_name: extractedDetails?.customer_name || draft.customer_name || chat?.customer_name || null,
      delivery_address: extractedDetails?.delivery_address || draft.delivery_address || null,
      city: extractedDetails?.city || draft.city || null,
      alt_phone: extractedDetails?.alt_phone || draft.alt_phone || null,
      order_ref: draft.order_ref || `ASM-${Date.now().toString().slice(-6)}`
    }
    const totals = calculateOrderTotals(campaign, mergedDraft.quantity, mergedDraft.discount_amount || 0)

    if (mergedDraft.delivery_address) {
      return respond({
        text: buildOrderSummaryText({ draftRef: mergedDraft.order_ref, campaign, totals, draft: mergedDraft, settings, mode }),
        buttons: getActionButtons(mode, 'order_confirm'),
        nextStage: 'PENDING_CONFIRMATION',
        intents: ['PROVIDE_CUSTOMER_DETAILS'],
        updatedDraft: mergedDraft,
        scheduleFollowups: true
      })
    }
    return respond({
      text: buildMissingDetailsPrompt({ campaign, totals, draft: mergedDraft, mode }),
      nextStage: 'COLLECTING_ORDER_DETAILS',
      intents: ['PROVIDE_CUSTOMER_DETAILS'],
      updatedDraft: mergedDraft,
      scheduleFollowups: true
    })
  }

  if (intents.includes('PURCHASE_INTENT') || (intents.includes('QUANTITY_UPDATE') && ['COLLECTING_ORDER_DETAILS', 'HOT_LEAD', 'PENDING_CONFIRMATION'].includes(currentStage))) {
    const qty = extractedQty || draft.quantity || 1
    const mergedDraft = {
      ...draft,
      product_id: campaign.product_id,
      quantity: qty,
      customer_name: extractedDetails?.customer_name || draft.customer_name || null,
      delivery_address: extractedDetails?.delivery_address || draft.delivery_address || null,
      city: extractedDetails?.city || draft.city || null,
      alt_phone: extractedDetails?.alt_phone || draft.alt_phone || null,
      order_ref: draft.order_ref || `ASM-${Date.now().toString().slice(-6)}`
    }
    const totals = calculateOrderTotals(campaign, mergedDraft.quantity, mergedDraft.discount_amount || 0)

    if (mergedDraft.delivery_address) {
      return respond({
        text: buildOrderSummaryText({ draftRef: mergedDraft.order_ref, campaign, totals, draft: mergedDraft, settings, mode }),
        buttons: getActionButtons(mode, 'order_confirm'),
        nextStage: 'PENDING_CONFIRMATION',
        intents,
        updatedDraft: mergedDraft,
        scheduleFollowups: true
      })
    }
    return respond({
      text: buildMissingDetailsPrompt({ campaign, totals, draft: mergedDraft, mode }),
      nextStage: 'COLLECTING_ORDER_DETAILS',
      intents,
      updatedDraft: mergedDraft,
      scheduleFollowups: true
    })
  }

  // 15. MULTI-INTENT DETERMINISTIC COMPOSER (Zero Gemini cost for verified facts!)
  // Handles combinations like "Price kyda delivery free da cod thiyeda?" in ONE natural reply!
  const deterministicParts = []
  let chosenMedia = null
  const priceText = fmtLkr(campaign.selling_price)
  const gift = campaign.complimentary_gift
  const codAvailable = Boolean(settings.cod_enabled && campaign.cod_enabled)

  if (intents.includes('PRICE_INQUIRY')) {
    deterministicParts.push(pickStyle(mode, {
      en: `${campaign.product_id === 'BRIDAL_COMBO' ? 'Our Bridal Combo' : 'Our Pinky Whitening Face Cream (40g)'} is ${priceText}.${gift ? ` It includes a FREE ${gift}!` : ''}`,
      si: `අපගේ ${campaign.product_id === 'BRIDAL_COMBO' ? 'Bridal Combo එකේ' : 'Pinky Whitening Face Cream (40g) එකේ'} මිල ${priceText}කි.${gift ? ` නොමිලේ ${gift} එකකුත් ලැබෙනවා!` : ''}`,
      singlish: `Ow 😊 ${campaign.product_id === 'BRIDAL_COMBO' ? 'Bridal Combo eka' : 'Pinky Whitening Face Cream (40g) eka'} ${priceText}.${gift ? ` ${gift} ekakuth FREE labenawa!` : ''}`,
      ta: `எமது ${campaign.product_id === 'BRIDAL_COMBO' ? 'Bridal Combo' : 'Pinky Whitening Face Cream (40g)'} விலை ${priceText}.${gift ? ` இலவச ${gift} வழங்கப்படும்!` : ''}`,
      tamilish: `Aama 😊 ${campaign.product_id === 'BRIDAL_COMBO' ? 'Bridal Combo' : 'Pinky Whitening Face Cream (40g)'} ${priceText} thaan.${gift ? ` ${gift}-um FREE ah kidaikkum!` : ''}`
    }))
  }

  if (intents.includes('DELIVERY_INQUIRY')) {
    deterministicParts.push(pickStyle(mode, {
      en: campaign.free_delivery ? '🚚 Islandwide delivery is FREE (1–3 working days).' : `🚚 Islandwide delivery is ${fmtLkr(campaign.delivery_charge)} (1–3 working days).`,
      si: campaign.free_delivery ? '🚚 දිවයින පුරා ඩිලිවරි සම්පූර්ණයෙන්ම නොමිලේ (වැඩ කරන දින 1–3).' : `🚚 ඩිලිවරි ගාස්තුව ${fmtLkr(campaign.delivery_charge)} (වැඩ කරන දින 1–3).`,
      singlish: campaign.free_delivery ? '🚚 Delivery islandwide FREE (wada karana dawas 1–3).' : `🚚 Delivery ${fmtLkr(campaign.delivery_charge)} (dawas 1–3).`,
      ta: campaign.free_delivery ? '🚚 இலங்கை முழுவதும் இலவச டெலிவரி (1–3 வேலை நாட்கள்).' : `🚚 டெலிவரி கட்டணம் ${fmtLkr(campaign.delivery_charge)} (1–3 வேலை நாட்கள்).`,
      tamilish: campaign.free_delivery ? '🚚 Islandwide delivery FREE (1–3 working days).' : `🚚 Delivery ${fmtLkr(campaign.delivery_charge)} (1–3 working days).`
    }))
  }

  if (intents.includes('PAYMENT_INQUIRY')) {
    deterministicParts.push(pickStyle(mode, {
      en: codAvailable ? `💵 Cash on Delivery (COD) is available — pay ${priceText} when your parcel arrives.` : '💵 Bank transfer payment is available for orders.',
      si: codAvailable ? `💵 Cash on Delivery (COD) පහසුකම තියෙනවා — භාණ්ඩ අතට ලැබුණු පසු ${priceText} ගෙවන්න.` : '💵 බැංකු තැන්පතු (Bank Transfer) මඟින් ගෙවිය හැක.',
      singlish: codAvailable ? `💵 COD (Cash on Delivery) thiyenawa — parcel eka athata labunama ${priceText} gewanna puluwan.` : '💵 Bank transfer walin pay karanna puluwan.',
      ta: codAvailable ? `💵 Cash on Delivery (COD) வசதி உள்ளது — பொருள் கைக்கு வந்த பின் ${priceText} செலுத்தினால் போதும்.` : '💵 Bank transfer மூலம் பணம் செலுத்தலாம்.',
      tamilish: codAvailable ? `💵 Cash on Delivery (COD) irukku — parcel kaiyil vandha apram ${priceText} kudutha podhum.` : '💵 Bank transfer moolam pay pannalam.'
    }))
  }

  if (intents.includes('LOCATION_INQUIRY')) {
    deterministicParts.push(pickStyle(mode, {
      en: `📍 ${settings.business_name} is based in ${settings.business_location}. We deliver islandwide right to your doorstep!`,
      si: `📍 අපගේ ආයතනය (${settings.business_name}) ${settings.business_location} හි පිහිටා ඇත. දිවයින පුරා ඕනෑම ප්‍රදේශයකට ඩිලිවරි කරනවා!`,
      singlish: `📍 Ape shop eka (${settings.business_name}) thiyenne ${settings.business_location}. Lankawa purama doorstep delivery denawa!`,
      ta: `📍 எமது நிறுவனம் (${settings.business_name}) ${settings.business_location} இல் அமைந்துள்ளது. இலங்கை முழுவதும் வீட்டிற்கே டெலிவரி செய்கிறோம்!`,
      tamilish: `📍 Enga shop (${settings.business_name}) ${settings.business_location}-la irukku. Sri Lanka full-a doorstep delivery pannuvom!`
    }))
  }

  if (intents.includes('USAGE_INSTRUCTIONS')) {
    deterministicParts.push(pickStyle(mode, knowledge.usage_instructions || { en: 'Use daily as directed on the label.' }))
  }

  if (intents.includes('PRODUCT_CONTENTS') || (intents.includes('PRODUCT_INQUIRY') && btnId === 'act_details')) {
    const itemsList = Array.isArray(knowledge.contents) ? knowledge.contents.map(i => `• ${i}`).join('\n') : ''
    deterministicParts.push(pickStyle(mode, {
      en: `${knowledge.descriptions?.en || ''}\n\nIncludes:\n${itemsList}\n💰 Price: ${priceText}${campaign.free_delivery ? ' • FREE delivery' : ''}`,
      si: `${knowledge.descriptions?.si || ''}\n\nඇතුළත් දේ:\n${itemsList}\n💰 මිල: ${priceText}${campaign.free_delivery ? ' • නොමිලේ ඩිලිවරි' : ''}`,
      singlish: `${knowledge.descriptions?.singlish || knowledge.descriptions?.en || ''}\n\nAthulath dewal:\n${itemsList}\n💰 Mila: ${priceText}${campaign.free_delivery ? ' • FREE delivery' : ''}`,
      ta: `${knowledge.descriptions?.ta || ''}\n\nஉள்ளடக்கம்:\n${itemsList}\n💰 விலை: ${priceText}${campaign.free_delivery ? ' • இலவச டெலிவரி' : ''}`,
      tamilish: `${knowledge.descriptions?.tamilish || knowledge.descriptions?.en || ''}\n\nIncluded:\n${itemsList}\n💰 Price: ${priceText}${campaign.free_delivery ? ' • FREE delivery' : ''}`
    }))
    if (/lip\s*balm|gift|free\s*gift/i.test(body) && campaign.product_id === 'BRIDAL_COMBO') {
      chosenMedia = selectMediaAsset({ productId: 'BRIDAL_COMBO', category: 'FREE_LIP_BALM_IMAGE', mediaLibrary, sentCategories: sentMedia, settings })
    }
  }

  if (intents.includes('INGREDIENT_INQUIRY')) {
    deterministicParts.push(pickStyle(mode, {
      en: `🌿 Key herbal ingredients: ${knowledge.ingredients}\nNo harsh bleaching chemicals or mercury added. ${knowledge.warnings?.en || ''}`,
      si: `🌿 ප්‍රධාන හර්බල් අමුද්‍රව්‍ය: ${knowledge.ingredients}\nහානිකර රසායනික හෝ බ්ලීචින් අඩංගු නැහැ. ${knowledge.warnings?.si || ''}`,
      singlish: `🌿 Herbal ingredients: ${knowledge.ingredients}\nHanikara bleaching chemicals ho mercury naha. ${knowledge.warnings?.singlish || ''}`,
      ta: `🌿 முக்கிய மூலிகை உள்ளடக்கம்: ${knowledge.ingredients}\nதீங்கு விளைவிக்கும் bleaching அல்லது mercury சேர்க்கப்படவில்லை. ${knowledge.warnings?.ta || ''}`,
      tamilish: `🌿 Main herbal ingredients: ${knowledge.ingredients}\nHarsh bleaching chemicals illa mercury illa. ${knowledge.warnings?.tamilish || ''}`
    }))
  }

  if (intents.includes('PRODUCT_AUTHENTICITY')) {
    deterministicParts.push(pickStyle(mode, {
      en: `Yes dear! 💕 ${settings.business_name} is a registered Sri Lankan herbal beauty brand based in ${settings.business_location}. All products are handcrafted herbal formulas${codAvailable ? ', and you only pay Cash on Delivery when you inspect your parcel' : ''}! 🌿`,
      si: `ඔව් dear! 💕 ${settings.business_name} යනු ශ්‍රී ලංකාවේ ලියාපදිංචි හර්බල් බියුටි ආයතනයක් (${settings.business_location}). 100% අපේම හර්බල් නිෂ්පාදන${codAvailable ? ' වන අතර භාණ්ඩ අතට ලැබුණු පසු මුදල් ගෙවිය හැක (COD)' : ''} 🌿`,
      singlish: `Ow dear! 💕 ${settings.business_name} kiyanne Sri Lankawe registered herbal beauty brand ekak (${settings.business_location}).${codAvailable ? ' Parcel eka athata labunama Cash on Delivery gewanna puluwan' : ''} 🌿`,
      ta: `ஆம் dear! 💕 ${settings.business_name} இலங்கையில் பதிவு செய்யப்பட்ட மூலிகை அழகு சாதன நிறுவனம் (${settings.business_location}).${codAvailable ? ' பொருள் கைக்கு வந்த பின் Cash on Delivery மூலம் பணம் செலுத்தலாம்' : ''} 🌿`,
      tamilish: `Aama dear! 💕 ${settings.business_name} Sri Lanka-la registered herbal beauty brand (${settings.business_location}).${codAvailable ? ' Parcel kaiyil vandha apram Cash on Delivery kudukkalam' : ''} 🌿`
    }))
    chosenMedia = selectMediaAsset({
      productId: campaign.product_id,
      category: 'DISPATCH_PROOF',
      mediaLibrary,
      sentCategories: sentMedia,
      settings
    }) || selectMediaAsset({
      productId: campaign.product_id,
      category: campaign.product_id === 'BRIDAL_COMBO' ? 'BRIDAL_ACTUAL_PRODUCT_PHOTO' : 'PINKY_ACTUAL_PRODUCT_PHOTO',
      mediaLibrary,
      sentCategories: sentMedia,
      settings
    })
  }

  if (intents.includes('REQUEST_PRODUCT_VIDEO')) {
    chosenMedia = selectMediaAsset({
      productId: campaign.product_id,
      category: 'PRODUCT_USAGE_VIDEO',
      mediaLibrary,
      sentCategories: sentMedia,
      settings
    })
    deterministicParts.push(pickStyle(mode, {
      en: chosenMedia
        ? `Here is our ${campaign.product_id === 'BRIDAL_COMBO' ? 'Bridal Combo' : 'Pinky Face Cream'} product video 🌸`
        : `You can explore our full product showcase & details at ${settings.website_url} 🌸`,
      si: chosenMedia
        ? `මෙන්න අපේ ${campaign.product_id === 'BRIDAL_COMBO' ? 'Bridal Combo' : 'Pinky Face Cream'} වීඩියෝව 🌸`
        : `සියලු විස්තර සහ ඡායාරූප ${settings.website_url} වෙබ් අඩවියෙන් බලන්න 🌸`,
      singlish: chosenMedia
        ? `Menna ape ${campaign.product_id === 'BRIDAL_COMBO' ? 'Bridal Combo' : 'Pinky Face Cream'} video eka 🌸`
        : `Okkoma details ${settings.website_url} eken balanna puluwan 🌸`,
      ta: chosenMedia
        ? `இதோ எமது ${campaign.product_id === 'BRIDAL_COMBO' ? 'Bridal Combo' : 'Pinky Face Cream'} தயாரிப்பு வீடியோ 🌸`
        : `முழு விவரங்களையும் ${settings.website_url} இல் பார்க்கலாம் 🌸`,
      tamilish: chosenMedia
        ? `Idho enga ${campaign.product_id === 'BRIDAL_COMBO' ? 'Bridal Combo' : 'Pinky Face Cream'} video 🌸`
        : `Full details ${settings.website_url}-la paarkalam 🌸`
    }))
  }

  if (intents.includes('REQUEST_PRODUCT_PHOTO')) {
    chosenMedia = selectMediaAsset({
      productId: campaign.product_id,
      category: campaign.product_id === 'BRIDAL_COMBO' ? 'BRIDAL_ACTUAL_PRODUCT_PHOTO' : 'PINKY_ACTUAL_PRODUCT_PHOTO',
      mediaLibrary,
      sentCategories: sentMedia,
      settings
    })
    deterministicParts.push(pickStyle(mode, {
      en: `Here is our actual ${campaign.product_id === 'BRIDAL_COMBO' ? 'Bridal Combo' : 'Pinky Whitening Face Cream (40g)'} product photo 🌸`,
      si: `මෙන්න අපේ ${campaign.product_id === 'BRIDAL_COMBO' ? 'Bridal Combo' : 'Pinky Whitening Face Cream (40g)'} සැබෑ ඡායාරූපය 🌸`,
      singlish: `Menna ape ${campaign.product_id === 'BRIDAL_COMBO' ? 'Bridal Combo' : 'Pinky Whitening Face Cream (40g)'} actual photo eka 🌸`,
      ta: `இதோ எமது ${campaign.product_id === 'BRIDAL_COMBO' ? 'Bridal Combo' : 'Pinky Whitening Face Cream (40g)'} உண்மையான புகைப்படம் 🌸`,
      tamilish: `Idho enga ${campaign.product_id === 'BRIDAL_COMBO' ? 'Bridal Combo' : 'Pinky Whitening Face Cream (40g)'} actual photo 🌸`
    }))
  }

  if (intents.includes('PRICE_OBJECTION') || intents.includes('DISCOUNT_REQUEST')) {
    if (campaign.product_id === 'BRIDAL_COMBO') {
      const pinky = (campaigns || DEFAULT_CAMPAIGNS).find(c => c.product_id === 'PINKY_CREAM')
      const pinkyPrice = fmtLkr(pinky?.selling_price || 4800)
      deterministicParts.push(pickStyle(mode, {
        en: `I completely understand 😊 Our prices are fixed to keep our herbal ingredients pure, and the Bridal Combo (${priceText}) gives you 5 full-size skincare products + FREE ${gift || 'Lip Balm'} + FREE islandwide delivery. If you'd prefer a single starter item, our Pinky Whitening Face Cream (40g) is ${pinkyPrice} with FREE delivery!`,
        si: `මම තේරුම් ගන්නවා 😊 හර්බල් අමුද්‍රව්‍ය වල ගුණාත්මකභාවය රැකගන්න මිල ස්ථාවරයි — Bridal Combo (${priceText}) එකට Full-Size නිෂ්පාදන 5ම + නොමිලේ ${gift || 'Lip Balm'} + නොමිලේ ඩිලිවරි ලැබෙනවා. තනි නිෂ්පාදනයක් විදියට පටන් ගන්න ඕන නම් Pinky Whitening Face Cream (40g) එක ${pinkyPrice} (නොමිලේ ඩිලිවරි) ට ගන්න පුළුවන්!`,
        singlish: `Mama therum gannawa 😊 Herbal quality eka rakaganna price eka fixed — Bridal Combo (${priceText}) ekata full-size products 5ma + FREE ${gift || 'Lip Balm'} + FREE delivery labenawa. Single item ekak try karanna one nam Pinky Face Cream (40g) eka ${pinkyPrice} (FREE delivery) ganna puluwan!`,
        ta: `நான் புரிந்துகொள்கிறேன் 😊 தூய மூலிகைத் தரத்திற்காக விலை நிலையானது — Bridal Combo (${priceText}) இல் 5 முழு அளவு பொருட்கள் + இலவச ${gift || 'Lip Balm'} + இலவச டெலிவரி அடங்கும். தனியாக முயற்சிக்க விரும்பினால் Pinky Face Cream (40g) ${pinkyPrice} (இலவச டெலிவரி) கிடைக்கும்!`,
        tamilish: `Puriyuthu dear 😊 Pure herbal quality-kaga price fixed thaan — Bridal Combo (${priceText})-la 5 full-size products + FREE ${gift || 'Lip Balm'} + FREE delivery kidaikkum. Single-a try panna venum na Pinky Face Cream (40g) ${pinkyPrice} (FREE delivery)-la edukkalam!`
      }))
    } else {
      deterministicParts.push(pickStyle(mode, {
        en: `I completely understand 😊 Our prices are fixed at ${priceText} for the full 40g jar with FREE islandwide delivery${codAvailable ? ' and Cash on Delivery' : ''}, so there are no extra delivery fees!`,
        si: `මම තේරුම් ගන්නවා 😊 40g සම්පූර්ණ jar එකේ මිල ${priceText} ස්ථාවර වන අතර දිවයින පුරා ඩිලිවරි සම්පූර්ණයෙන්ම නොමිලේ — අමතර ගාස්තු කිසිවක් නැහැ!`,
        singlish: `Mama therum gannawa 😊 40g jar eka ${priceText} fixed price, habai islandwide delivery FREE nisa extra charges kisima deyak naha!`,
        ta: `நான் புரிந்துகொள்கிறேன் 😊 40g முழு ஜார் விலை ${priceText} நிலையானது, மேலும் இலங்கை முழுவதும் இலவச டெலிவரி என்பதால் கூடுதல் கட்டணம் எதுவும் இல்லை!`,
        tamilish: `Puriyuthu dear 😊 40g jar price ${priceText} fixed thaan, aana islandwide delivery FREE — extra charges ethuvum illa!`
      }))
    }
  }

  if (deterministicParts.length > 0) {
    const followUp = pickStyle(mode, {
      en: 'Would you like to place an order? 😊',
      si: 'ඇණවුම් කිරීමට කැමතිද? 😊',
      singlish: 'Oyata order ekak danna oneda? 😊',
      ta: 'ஆர்டர் செய்ய விரும்புகிறீர்களா? 😊',
      tamilish: 'Order panna viruppama? 😊'
    })
    return respond({
      text: `${deterministicParts.join('\n\n')}\n\n${followUp}`,
      buttons: getActionButtons(mode, 'order_only'),
      media: chosenMedia,
      nextStage: intents.includes('PRICE_OBJECTION') ? 'OBJECTION_HANDLING' : 'INTERESTED',
      intents,
      scheduleFollowups: true
    })
  }

  // 16a. NEW PRODUCTS INQUIRY ("monada aluth products", "pudhu products enna", "new products")
  // Never invents new launches and NEVER promotes Bridal Combo unless explicitly flagged is_new!
  if (intents.includes('NEW_PRODUCTS_INQUIRY')) {
    const verifiedNew = (Array.isArray(catalogProducts) ? catalogProducts : []).filter(p => p.is_new === true)
    if (verifiedNew.length > 0) {
      const listTxt = verifiedNew.slice(0, 5).map(p => `• ${p.name} (${p.size || ''}) — ${fmtLkr(p.price)}`).join('\n')
      return respond({
        text: pickStyle(mode, {
          en: `Here are our newly launched AM Soul Mate products 🌸\n\n${listTxt}\n\n🌐 Full range: ${settings.website_url}\nWhich one would you like to know more about?`,
          si: `අපේ අලුතින් හඳුන්වා දුන් නිෂ්පාදන මෙන්න 🌸\n\n${listTxt}\n\n🌐 සියලු විස්තර: ${settings.website_url}\nමේවායින් මොන නිෂ්පාදනය ගැනද දැනගන්න කැමති?`,
          singlish: `Ape aluthin handunwa dunna products menna 🌸\n\n${listTxt}\n\n🌐 Website: ${settings.website_url}\nMewa walin mona product eka ganada danaganna one?`,
          ta: `எமது புதிய தயாரிப்புகள் இதோ 🌸\n\n${listTxt}\n\n🌐 முழு விவரம்: ${settings.website_url}\nஇவற்றில் எதைப் பற்றி மேலும் தெரிந்துகொள்ள விரும்புகிறீர்கள்?`,
          tamilish: `Enga pudhu products idho 🌸\n\n${listTxt}\n\n🌐 Website: ${settings.website_url}\nIdhula entha product pathi details venum?`
        }),
        buttons: getActionButtons(mode, 'new_products'),
        nextStage: 'NEW_PRODUCT_DISCOVERY',
        intents: ['NEW_PRODUCTS_INQUIRY']
      })
    }
    return respond({
      text: pickStyle(mode, {
        en: `You're asking about newly launched products, right? 😊 We don't have any verified new launches listed right now — would you like me to show our current herbal skincare & haircare catalogue (${settings.website_url})?`,
        si: `ඔයා අහන්නේ අපේ අලුතින් හඳුන්වා දුන් products ගැන නේද? 😊 අලුත් products ගැන තහවුරු කළ විස්තර දැනට ලබාගත නොහැකියි. අපේ දැනට තියෙන products පෙන්වන්නද?`,
        singlish: `Oya ahanne ape aluthin awilla thiyena products gana neda? 😊 Aluth products gana verified details danata naha — ape danata thiyena herbal products tika pennannada?`,
        ta: `நீங்கள் புதிதாக அறிமுகப்படுத்தப்பட்ட தயாரிப்புகள் பற்றி கேட்கிறீர்களா? 😊 புதிய தயாரிப்புகள் பற்றிய உறுதிப்படுத்தப்பட்ட தகவல் தற்போது இல்லை. எமது தற்போதைய தயாரிப்புகளைக் காட்டட்டுமா?`,
        tamilish: `Neenga pudhu products pathi kekkuringala? 😊 Pudhu launches pathi verified details ippo illa — enga current herbal products list-a anuppattuma?`
      }),
      buttons: getActionButtons(mode, 'new_products'),
      nextStage: 'NEW_PRODUCT_DISCOVERY',
      intents: ['NEW_PRODUCTS_INQUIRY']
    })
  }

  // 16b. GENERAL / OTHER PRODUCTS DISCOVERY ("wena products monada", "monada products", "vera products iruka", "Other Products" button)
  if (btnId === 'pick_catalog' || intents.includes('OTHER_PRODUCTS_INQUIRY') || intents.includes('GENERAL_PRODUCT_DISCOVERY')) {
    const liveItems = (Array.isArray(catalogProducts) && catalogProducts.length ? catalogProducts : [])
    const topItems = liveItems.slice(0, 6).map(p => `• ${p.name} (${p.size || ''}) — ${fmtLkr(p.price)}`).join('\n')
    const count = liveItems.length || 22
    return respond({
      text: pickStyle(mode, {
        en: `Here are some popular items from our ${count}-product Sri Lankan herbal catalogue 🌸\n\n${topItems}\n\n🌐 Browse all ${count} products: ${settings.website_url}\nTell me the name of any product for photos, usage, or pricing!`,
        si: `අපේ ශ්‍රී ලාංකික හර්බල් නිෂ්පාදන ${count} අතරින් ජනප්‍රිය නිෂ්පාදන කිහිපයක් 🌸\n\n${topItems}\n\n🌐 සියලුම නිෂ්පාදන බලන්න: ${settings.website_url}\nඕනෑම නිෂ්පාදනයක නම කියන්න — ඡායාරූප සහ විස්තර එවන්නම්!`,
        singlish: `Ape Sri Lankan herbal products ${count} atharin popular items tikak menna 🌸\n\n${topItems}\n\n🌐 Okkoma products balanna: ${settings.website_url}\nOnama product ekaka nama kiyanna — photo ekka details ewannam!`,
        ta: `எமது ${count} இலங்கை மூலிகை தயாரிப்புகளில் சில பிரபலமானவை 🌸\n\n${topItems}\n\n🌐 அனைத்து தயாரிப்புகள்: ${settings.website_url}\nஎந்த தயாரிப்பின் பெயரையும் சொல்லுங்கள் — புகைப்படம் & விவரம் அனுப்புகிறேன்!`,
        tamilish: `Enga ${count} Sri Lankan herbal products-la popular items sila idho 🌸\n\n${topItems}\n\n🌐 Ellam products paarka: ${settings.website_url}\nEntha product name venalum sollunga — photo oda details anuppuven!`
      }),
      buttons: getActionButtons(mode, 'discovery'),
      nextStage: 'PRODUCT_DISCOVERY',
      intents: intents.includes('OTHER_PRODUCTS_INQUIRY') ? ['OTHER_PRODUCTS_INQUIRY'] : ['GENERAL_PRODUCT_DISCOVERY']
    })
  }

  // 16c. PRODUCT COMPARISON ("compare", "bridal vs pinky", "mokakda hoda")
  if (intents.includes('PRODUCT_COMPARISON')) {
    const bridal = (campaigns || DEFAULT_CAMPAIGNS).find(c => c.product_id === 'BRIDAL_COMBO')
    const pinky = (campaigns || DEFAULT_CAMPAIGNS).find(c => c.product_id === 'PINKY_CREAM')
    const bPrice = fmtLkr(bridal?.selling_price || 9799)
    const pPrice = fmtLkr(pinky?.selling_price || 4800)
    return respond({
      text: pickStyle(mode, {
        en: `Here's a quick comparison 🌸\n\n1️⃣ Pinky Whitening Face Cream (40g) — ${pPrice}: Great if you want one daily glow & spot-care face cream.\n2️⃣ Bridal Combo (5 full-size products + FREE ${bridal?.complimentary_gift || 'Lip Balm'}) — ${bPrice}: Full morning & night skincare routine (Face Wash, Rose Toner, Kumkumadi Serum, Butterfly Pea Gel + Pinky Cream).\n\nBoth include FREE islandwide delivery! Which suits you better?`,
        si: `කෙටි සැසඳීමක් මෙන්න 🌸\n\n1️⃣ Pinky Whitening Face Cream (40g) — ${pPrice}: දිනපතා පාවිච්චියට තනි face cream එකක් විතරක් ඕන නම් හොඳයි.\n2️⃣ Bridal Combo (නිෂ්පාදන 5 + නොමිලේ ${bridal?.complimentary_gift || 'Lip Balm'}) — ${bPrice}: සම්පූර්ණ උදේ/රාත්‍රී සම සත්කාර පැක් එකක් ඕන නම් වඩාත් සුදුසුයි.\n\nදෙකටම දිවයින පුරා ඩිලිවරි නොමිලේ! ඔයාට කොයි එකද වඩා ගැළපෙන්නේ?`,
        singlish: `Podi comparison ekak menna 🌸\n\n1️⃣ Pinky Whitening Face Cream (40g) — ${pPrice}: Daily use karanna single face cream ekak witharak ona nam hondai.\n2️⃣ Bridal Combo (products 5 + FREE ${bridal?.complimentary_gift || 'Lip Balm'}) — ${bPrice}: Full skincare routine ekakma ona nam best value.\n\nDekatama islandwide delivery FREE! Oyata koi ekada set wenne?`,
        ta: `சிறிய ஒப்பீடு இதோ 🌸\n\n1️⃣ Pinky Whitening Face Cream (40g) — ${pPrice}: தினசரி பயன்பாட்டிற்கு ஒரு face cream மட்டும் போதும் என்றால் சிறந்தது.\n2️⃣ Bridal Combo (5 முழு அளவு + இலவச ${bridal?.complimentary_gift || 'Lip Balm'}) — ${bPrice}: முழுமையான காலை/இரவு சரும பராமரிப்புத் தொகுப்பு.\n\nஇரண்டிற்கும் இலவச டெலிவரி! உங்களுக்கு எது பொருத்தமாக இருக்கும்?`,
        tamilish: `Chinna comparison idho 🌸\n\n1️⃣ Pinky Whitening Face Cream (40g) — ${pPrice}: Daily use-ku single face cream mattum venum na super.\n2️⃣ Bridal Combo (5 full-size + FREE ${bridal?.complimentary_gift || 'Lip Balm'}) — ${bPrice}: Complete morning/night skincare routine.\n\nRendukkum FREE delivery irukku! Unga-ku edhu best-a irukkum?`
      }),
      buttons: getActionButtons(mode, 'welcome_picker'),
      nextStage: 'ENGAGED',
      intents: ['PRODUCT_COMPARISON']
    })
  }

  // 16b0. Festive / New Year Wishes ("Suba nawa wasarak wewa", "Happy New Year", "Puthandu vazhthukkal")
  if (intents.includes('FESTIVE_GREETING')) {
    const prodLabel = hasSelectedProduct ? getOfferDisplayName(campaign) : null
    return respond({
      text: pickStyle(mode, {
        en: prodLabel
          ? `Wishing you a very Happy & Blessed New Year from AM Soul Mate! 🌸✨\n\nWould you like to continue with our ${prodLabel} (${priceText}), or explore any other herbal skincare items?`
          : `Wishing you a very Happy & Blessed New Year from AM Soul Mate! 🌸✨\n\nHow can we help you glow this year? Tap below to explore our herbal collection!`,
        si: prodLabel
          ? `ඔබටත් සුබ නව වසරක් වේවා! 🌸✨ AM Soul Mate වෙතින් උණුසුම් සුබ පැතුම්!\n\nඅපේ ${prodLabel} (${priceText}) ගැන තව විස්තර දැනගන්නද, නැත්නම් ඇණවුම් කරමුද?`
          : `ඔබටත් සුබ නව වසරක් වේවා! 🌸✨ AM Soul Mate වෙතින් උණුසුම් සුබ පැතුම්!\n\nඅද ඔබට මොන හර්බල් නිෂ්පාදනය ගැනද විස්තර අවශ්‍ය?`,
        singlish: prodLabel
          ? `Oyatath suba nawa wasarak wewa! 🌸✨ AM Soul Mate wenuwen unusum suba pathum!\n\nApe ${prodLabel} (${priceText}) gana thawa wisthara danagannada, nathnam order ekak damuda?`
          : `Oyatath suba nawa wasarak wewa! 🌸✨ AM Soul Mate wenuwen unusum suba pathum!\n\nAda oyata ape herbal skincare products gana monawada danaganna one?`,
        ta: prodLabel
          ? `உங்களுக்கும் இனிய புத்தாண்டு வாழ்த்துக்கள்! 🌸✨ AM Soul Mate சார்பாக அன்பான வாழ்த்துக்கள்!\n\nஎமது ${prodLabel} (${priceText}) பற்றி மேலும் விவரங்கள் வேண்டுமா அல்லது ஆர்டர் செய்யலாமா?`
          : `உங்களுக்கும் இனிய புத்தாண்டு வாழ்த்துக்கள்! 🌸✨ AM Soul Mate சார்பாக அன்பான வாழ்த்துக்கள்!\n\nஇன்று எந்த மூலிகை தயாரிப்பு பற்றி உங்களுக்கு உதவலாம்?`,
        tamilish: prodLabel
          ? `Unga-lukkum iniya puthandu vazhthukkal! 🌸✨ AM Soul Mate sarbaaga anbaana vazhthukkal!\n\nEnga ${prodLabel} (${priceText}) pathi innum details venuma illa order podalama?`
          : `Unga-lukkum iniya puthandu vazhthukkal! 🌸✨ AM Soul Mate sarbaaga anbaana vazhthukkal!\n\nInniku entha herbal product pathi unga-ku help pannalam?`
      }),
      buttons: hasSelectedProduct ? getActionButtons(mode, 'offer') : getActionButtons(mode, 'welcome_picker'),
      nextStage: hasSelectedProduct ? 'ENGAGED' : 'NEW_LEAD',
      intents: ['FESTIVE_GREETING']
    })
  }

  // 16b. Generic Greeting with NO ad referral & NO product picked -> Brand Welcome Banner (once) + clean picker
  if (intents.includes('GREETING') && productSource !== 'ad_referral' && productSource !== 'message_keyword' && productSource !== 'button_pick') {
    const brandMedia = selectMediaAsset({
      productId: 'BRAND',
      category: 'BRAND_WELCOME_IMAGE',
      mediaLibrary,
      sentCategories: sentMedia,
      settings
    })
    return respond({
      text: pickStyle(mode, {
        en: 'Hi! Welcome to AM Soul Mate 🌸\n100% Sri Lankan Herbal Beauty Care.\n\nWhich product can I help you with today?',
        si: 'ආයුබෝවන්! AM Soul Mate වෙත සාදරයෙන් පිළිගනිමු 🌸\n100% දේශීය හර්බල් බියුටි නිෂ්පාදන.\n\nඅද ඔබට මොන නිෂ්පාදනය ගැනද විස්තර අවශ්‍ය?',
        singlish: 'Hi! AM Soul Mate ekata sadarayen piliganimu 🌸\n100% Sri Lankan Herbal Beauty Care.\n\nAda oyata mona product eka ganada danaganna one?',
        ta: 'வணக்கம்! AM Soul Mate-க்கு அன்புடன் வரவேற்கிறோம் 🌸\n100% இலங்கை இயற்கை மூலிகை அழகுப் பராமரிப்பு.\n\nஇன்று எந்த தயாரிப்பு பற்றி உங்களுக்கு உதவலாம்?',
        tamilish: 'Vanakkam! AM Soul Mate-ku anbudan varaverkirom 🌸\n100% Sri Lankan Herbal Beauty Care.\n\nInniku entha product pathi unga-ku details venum?'
      }),
      buttons: getActionButtons(mode, 'welcome_picker'),
      media: brandMedia,
      nextStage: 'NEW_LEAD',
      intents: ['GREETING']
    })
  }

  // 16c. Other Storefront Catalog Product Mention — Fuzzy search across ALL 22 real website products!
  // Handles exact names AND typos like "papaya", "papya", "papaya jony", "kumkumdi", "charcol", "under eye", "body lotion"
  // Skip fuzzy catalog hijack when customer is asking a skin-suitability question about an already-selected product!
  if (
    productSource !== 'ad_referral' &&
    productSource !== 'button_pick' &&
    productSource !== 'message_keyword' &&
    !(hasSelectedProduct && intents.includes('PRODUCT_SUITABILITY'))
  ) {
    const quickMatch = CATALOG_QUICK_ITEMS.find(item => item.pattern.test(body))
    const fuzzyProd = !quickMatch ? findCatalogProduct(body, catalogProducts) : null
    const matchedItem = quickMatch
      ? quickMatch
      : fuzzyProd
        ? {
            id: fuzzyProd.id,
            category: `CATALOG_${fuzzyProd.id.toUpperCase().replace(/[^A-Z0-9]/g, '_')}`,
            name: fuzzyProd.name,
            size: fuzzyProd.size || 'Standard',
            price: fuzzyProd.price,
            summary: fuzzyProd.subtitle || fuzzyProd.description || '',
            url: fuzzyProd.image ? `https://www.amsoulmate.com/${String(fuzzyProd.image).replace(/^\/+/, '')}` : null
          }
        : null

    if (matchedItem) {
      // Persist exact catalog product ID so tapping "Order now" checks out THIS product (not Bridal Combo!)
      attribution.active_product_id = matchedItem.id
      attribution.active_campaign_id = `CATALOG_${matchedItem.id.toUpperCase()}`
      const catMedia = settings.send_media_enabled && matchedItem.url && !sentMedia.includes(matchedItem.category)
        ? { id: matchedItem.id, product_id: matchedItem.id, category: matchedItem.category, url: matchedItem.url, title: matchedItem.name, redacted_verified: true, active: true }
        : null
      const pTxt = fmtLkr(matchedItem.price)
      return respond({
        text: pickStyle(mode, {
          en: `🌸 ${matchedItem.name} (${matchedItem.size}) — ${pTxt}\n${matchedItem.summary}\n\n🌐 View & order: ${settings.website_url}\nWould you like to order this item or ask anything about it?`,
          si: `🌸 ${matchedItem.name} (${matchedItem.size}) — ${pTxt}\n${matchedItem.summary}\n\n🌐 විස්තර සහ ඇණවුම්: ${settings.website_url}\nමෙය ඇණවුම් කිරීමට හෝ තව විස්තර දැනගන්න කැමතිද?`,
          singlish: `🌸 ${matchedItem.name} (${matchedItem.size}) — ${pTxt}\n${matchedItem.summary}\n\n🌐 Website: ${settings.website_url}\nMeka order karannada nathnam thawa wisthara danaganna oneda?`,
          ta: `🌸 ${matchedItem.name} (${matchedItem.size}) — ${pTxt}\n${matchedItem.summary}\n\n🌐 விவரம் & ஆர்டர்: ${settings.website_url}\nஇதை ஆர்டர் செய்யலாமா அல்லது மேலும் விவரம் வேண்டுமா?`,
          tamilish: `🌸 ${matchedItem.name} (${matchedItem.size}) — ${pTxt}\n${matchedItem.summary}\n\n🌐 Website: ${settings.website_url}\nIdha order pannalama illa innum details venuma?`
        }),
        buttons: getActionButtons(mode, 'order_only'),
        media: catMedia,
        nextStage: 'ENGAGED',
        intents: ['PRODUCT_INQUIRY']
      })
    }
  }

  // 16d. Ad Click, Product Button Pick, or Explicit Bridal/Pinky Mention -> Product-Specific First Response WITH Matching Photo
  if (productSource === 'ad_referral' || productSource === 'button_pick' || (intents.includes('PRODUCT_INQUIRY') && productSource === 'message_keyword')) {
    const mediaCat = campaign.product_id === 'PINKY_CREAM' ? 'PINKY_ACTUAL_PRODUCT_PHOTO' : 'BRIDAL_PROMOTIONAL_IMAGE'
    const headerMedia = selectMediaAsset({ productId: campaign.product_id, category: mediaCat, mediaLibrary, sentCategories: sentMedia, settings })
    return respond({
      text: buildFirstOfferText(campaign, mode),
      buttons: getActionButtons(mode, 'offer'),
      media: headerMedia,
      nextStage: 'PRODUCT_PRESENTED',
      intents: ['PRODUCT_INQUIRY'],
      scheduleFollowups: true
    })
  }

  // 17. HYBRID GEMINI SEMANTIC PATH (for complex, suitability, results, mixed-language, or unseen phrasing)
  let geminiError = null
  if (settings.ai_enabled && campaign.ai_enabled !== false && apiKey) {
    const aiOut = await geminiCaller({
      message: body,
      langProfile,
      campaign,
      knowledge,
      settings,
      catalogProducts,
      hasSelectedProduct,
      conversationSummary: chat?.conversation_summary || '',
      recentMessages,
      currentStage,
      apiKey,
      onError: err => { geminiError = err }
    })
    if (aiOut) {
      if (aiOut.requiresHumanAgent) {
        return respond({
          text: aiOut.responseText,
          handover: true,
          handoverReason: aiOut.humanHandoverReason || 'ai_escalated',
          nextStage: 'HUMAN_HANDOVER',
          intents: aiOut.intents,
          aiUsed: true,
          cancelFollowups: true
        })
      }
      const aiMedia = aiOut.mediaCategory
        ? selectMediaAsset({ productId: campaign.product_id, category: aiOut.mediaCategory, mediaLibrary, sentCategories: sentMedia, settings })
        : null
      return respond({
        text: aiOut.responseText,
        buttons: hasSelectedProduct ? getActionButtons(mode, 'offer') : getActionButtons(mode, 'discovery'),
        media: aiMedia,
        nextStage: aiOut.nextConversationStage || 'ENGAGED',
        intents: aiOut.intents,
        aiUsed: true,
        responseSource: 'GEMINI',
        geminiModel: aiOut.modelUsed || process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
        scheduleFollowups: true
      })
    }
  }

  // 18. SAFE RELEVANT FALLBACK (NEVER pushes unrelated Bridal Combo promo in English!)
  if (hasSelectedProduct) {
    return respond({
      text: pickStyle(mode, {
        en: `I'd love to help with our ${campaign.product_id === 'BRIDAL_COMBO' ? 'Bridal Combo' : 'Pinky Whitening Face Cream (40g)'} (${priceText}) 🌸 Tap below for details, how to use, or to order — or let me know what you'd like to ask!`,
        si: `අපේ ${campaign.product_id === 'BRIDAL_COMBO' ? 'Bridal Combo එක' : 'Pinky Whitening Face Cream (40g) එක'} (${priceText}) ගැන උදව් කරන්න සූදානම් 🌸 පහත බොත්තමක් ඔබන්න හෝ ඔබේ ප්‍රශ්නය මෙහි එවන්න!`,
        singlish: `Ape ${campaign.product_id === 'BRIDAL_COMBO' ? 'Bridal Combo eka' : 'Pinky Whitening Face Cream (40g) eka'} (${priceText}) gana help karanna puluwan 🌸 Pahala button ekak obanna nathnam oya ahanna ona de kiyanna!`,
        ta: `எமது ${campaign.product_id === 'BRIDAL_COMBO' ? 'Bridal Combo' : 'Pinky Whitening Face Cream (40g)'} (${priceText}) பற்றி உதவத் தயார் 🌸 கீழே உள்ள பட்டனை அழுத்தவும் அல்லது உங்கள் கேள்வியை அனுப்பவும்!`,
        tamilish: `Enga ${campaign.product_id === 'BRIDAL_COMBO' ? 'Bridal Combo' : 'Pinky Whitening Face Cream (40g)'} (${priceText}) pathi help panna ready 🌸 Keela irukkura button press pannunga illa unga question kelunga!`
      }),
      buttons: getActionButtons(mode, 'offer'),
      nextStage: 'ENGAGED',
      intents,
      responseSource: 'FALLBACK',
      geminiError,
      scheduleFollowups: true
    })
  }

  return respond({
    text: pickStyle(mode, {
      en: `I want to make sure I help you with the right product 😊 Are you looking for a specific skincare/haircare item, or would you like to browse our full herbal catalogue (${settings.website_url})?`,
      si: `ඔබට නිවැරදිව උදව් කරන්න කැමතියි 😊 ඔබ සොයන්නේ විශේෂිත නිෂ්පාදනයක් ගැනද, නැත්නම් අපේ සියලු නිෂ්පාදන බලන්නද (${settings.website_url})?`,
      singlish: `Oyata hariyata udaw karanna one 😊 Oya hoyanne wishesha product ekak ganada, nathnam ape okkoma herbal products balannada (${settings.website_url})?`,
      ta: `உங்களுக்குச் சரியாக உதவ விரும்புகிறேன் 😊 குறிப்பிட்ட தயாரிப்பு பற்றி கேட்கிறீர்களா அல்லது எமது அனைத்து தயாரிப்புகளையும் பார்க்க விரும்புகிறீர்களா (${settings.website_url})?`,
      tamilish: `Unga-ku correct-a help pannanum 😊 Neenga specific product pathi kekkuringala illa enga full herbal catalogue paarkalama (${settings.website_url})?`
    }),
    buttons: getActionButtons(mode, 'discovery'),
    nextStage: 'BROWSING',
    intents,
    responseSource: 'FALLBACK',
    geminiError
  })
}
