// AM Soul Mate — 4-Step Sinhala & English Bridal Pack Closing Flow
// Ad IDs: 120251006492950585 (Sinhala), 120251006492840585 (English)
const ads = new Map([
  ['120251006492950585', 'si'],
  ['120251006492840585', 'en']
])

export function getButtons(lang, mode = 'full') {
  if (lang === 'si') {
    if (mode === 'order_only') {
      return [
        { id: 'order', title: 'ඇණවුම් කරන්න' },
        { id: 'human', title: 'කණ්ඩායම අමතන්න' }
      ]
    }
    return [
      { id: 'order', title: 'ඇණවුම් කරන්න' },
      { id: 'delivery', title: 'ඩිලිවරි විස්තර' },
      { id: 'human', title: 'කණ්ඩායම අමතන්න' }
    ]
  }
  if (mode === 'order_only') {
    return [
      { id: 'order', title: 'Order Now' },
      { id: 'human', title: 'Chat with Team' }
    ]
  }
  return [
    { id: 'order', title: 'Order Now' },
    { id: 'delivery', title: 'Delivery & COD' },
    { id: 'human', title: 'Chat with Team' }
  ]
}

export function extractInput(m) {
  const btnId = m?.interactive?.button_reply?.id?.trim() || ''
  const btnTitle = m?.interactive?.button_reply?.title?.trim() || ''
  const text = m?.text?.body?.trim() || ''
  return { btnId, body: text || btnTitle }
}

export function reply(state, m) {
  const { btnId, body } = extractInput(m)
  const ad = ads.get(m?.referral?.source_id)
  // Detect Sinhala/Singlish, Tamil/Tanglish, or clean English dynamically per message
  const hasSinhala = /[\u0d80-\u0dff]/u.test(body)
  const hasTamil = /[\u0b80-\u0bff]/u.test(body)
  const singlish = /\b(koh?ma?da?|kohmd|koheda|thiyenne|thiyena|tiynee|toyenne|tiyenne|aluth|monawada|monada|badu|meka|hodaida|hodada|hoda|sudu|kalui|lapa|kurula|kiyada|keeyada|gana|ganna|oni|one|wistara|wisthara|pawichchi|use\s*karan|dawas|sathi|muna|sama|wenne|wenawada|wenawa|mage|mata|oya|oyala|eka|thiyenawa|nadda|puluvanda|puluwanda|lankawa|ewanna|denna|karanna|akka|nangi|aththada|da)\b/i.test(body)
  const isClearEnglish = /^[a-z0-9\s.,?!'"-]+$/i.test(body) && !singlish && /[a-z]{2,}/i.test(body)

  let lang = state?.lang || ad || 'en'
  if (hasSinhala || singlish) lang = 'si'
  else if (ad) lang = ad
  else if (hasTamil) lang = 'en' // handled cleanly by Gemini AI in Tamil if needed
  else if (isClearEnglish) lang = 'en'
  const si = lang === 'si'
  const say = (stage, en, sl, extra = {}) => ({ stage, lang, text: si ? sl : en, ...extra })

  // Allow fresh greetings or explicit buttons even after an earlier order/handoff so customers are never ignored
  const isRestart = /^(hi|hello|hey|bridal|බ්‍රයිඩල්|menu|details|start|koh?ma?da?|kohmd|ආයුබෝවන්|හෙලෝ)/i.test(body)
  if ((state?.stage === 'order' || state?.stage === 'manual') && !['order', 'delivery'].includes(btnId) && !isRestart) return

  // Explicit opt-out
  if (/^(stop|unsubscribe|නවත්වන්න)$/i.test(body)) return { stage: 'manual', lang }

  const human = () => say(
    'manual',
    'Our beauty team will take it from here and reply to you shortly 💕',
    'අපේ කණ්ඩායම ඉක්මනින්ම ඔබට මෙහිදී පිළිතුරු දෙයි 💕'
  )

  if (!body && !btnId) return human()
  if (btnId === 'human' || body === '3' || /human|agent|staff|කෙනෙක්|කණ්ඩායම අමතන්න/i.test(body)) {
    return human()
  }

  // Step 1: Full Bridal Pack Offer + Trust + Interactive Buttons
  const offer = say(
    'details',
    'AM Soul Mate Bridal Pack 💕 Rs. 9,799\n100% Natural Herbal Skincare • Handcrafted in Sri Lanka\n\nIncludes 5 Full-Size Products:\n• Rice Water Face Wash\n• Rose Face Toner\n• Kumkumadi Thailam Serum\n• Butterfly Pea Gel\n• Pinky Face Cream\n\n🎁 FREE Lip Balm + FREE Islandwide Delivery\n💵 Pay Cash on Delivery (COD)\n\nTap a button below (or reply 1 to order, 2 for delivery details, 3 for our team).',
    'AM Soul Mate බ්‍රයිඩල් පැක් එක 💕 රු. 9,799/=\n100% දේශීය හර්බල් බියුටි නිෂ්පාදන 🌿\n\nFull-Size නිෂ්පාදන 5ක් ඇතුළත්:\n• Rice Water Face Wash\n• Rose Face Toner\n• Kumkumadi Thailam Serum\n• Butterfly Pea Gel\n• Pinky Face Cream\n\n🎁 FREE Lip Balm + දිවයින පුරා නොමිලේ ඩිලිවරි\n💵 භාණ්ඩ ලැබුණු පසු මුදල් ගෙවන්න (COD)\n\nපහත බොත්තමක් ඔබන්න (හෝ ඇණවුම් කරන්න 1, ඩිලිවරි විස්තර සඳහා 2, අපේ කණ්ඩායම සඳහා 3 එවන්න).',
    { buttons: getButtons(lang, 'full') }
  )

  // Step 4: Capture Address & Confirm Order (if already in 'address' stage)
  if (state?.stage === 'address') {
    if (/cancel|no|එපා|නෑ/i.test(body)) return human()
    const looksLikeQuestion =
      /[?？]/.test(body) ||
      /\b(how|what|where|when|is it|can i|neenga|ennga|enga|enna|epdi|koheda|komada|kohmad|kiyada|sudu|hodaida|කොහොමද|කොහෙද|හොඳද|දවස්)\b/i.test(body)
    const words = body.split(/[\s,]+/).filter(Boolean)
    const looksLikeAddress = body.length >= 15 && words.length >= 3 && !looksLikeQuestion

    if (!looksLikeAddress) {
      return { stage: 'address', lang, needsAI: true, question: body, buttons: getButtons(lang, 'order_only') }
    }
    return say(
      'order',
      'Thank you! 💕 We have received your Bridal Pack (Rs. 9,799 • Free COD + Free Lip Balm) details. Our team will verify your address and confirm dispatch right here shortly.',
      'බොහොම ස්තුතියි! 💕 ඔබගේ බ්‍රයිඩල් පැක් (රු. 9,799 • නොමිලේ ඩිලිවරි + FREE Lip Balm) විස්තර අපට ලැබුණා. අපේ කණ්ඩායම ලිපිනය පරීක්ෂා කර භාණ්ඩ යැවීමට පෙර මෙහිදී තහවුරු කරයි.',
      { orderDetails: body }
    )
  }

  // Step 3: Explicit Order Intent -> Ask for Name & Full Delivery Address
  if (
    btnId === 'order' ||
    (state && /^(1|order|order now|yes|buy|ඇණවුම් කරන්න|ඕඩර් කරන්න|ගන්න ඕන|ඔව්)$/i.test(body))
  ) {
    return say(
      'address',
      'Wonderful! To reserve your Bridal Pack (Rs. 9,799 • Free Lip Balm • Free COD), please send your:\n• Full Name\n• Full Delivery Address (including Town/District)\n• Backup Phone Number (optional)\n\nin one message 👇',
      'ඉතා හොඳයි! ඔබගේ බ්‍රයිඩල් පැක් (රු. 9,799 • FREE Lip Balm • නොමිලේ ඩිලිවරි) ඇණවුම වෙන් කරගැනීමට කරුණාකර:\n• සම්පූර්ණ නම\n• නගරය/දිස්ත්‍රික්කය ඇතුළු සම්පූර්ණ ලිපිනය\n• අමතර දුරකථන අංකයක් (තිබේ නම්)\n\nඑකම පණිවිඩයකින් එවන්න 👇'
    )
  }

  // Entry from Ad, simple greeting, or explicit details/price request -> Step 1 Offer
  const isGreeting = /^(hi|hello|hey|hi\s+how\s+are\s+you|how\s+are\s+you|good\s*(morning|afternoon|evening)|koh?ma?da?|kohmd|ආයුබෝවන්|හෙලෝ)[?!.\s]*$/i.test(body)
  if (ad || isGreeting || /^(bridal\s*pack|බ්‍රයිඩල්\s*පැක්|details|price|menu|විස්තර|මිල|kiyada|keeyada|gana\s*kiyada)[?!.\s]*$/i.test(body)) {
    return offer
  }

  // Step 2a: Delivery & COD Reassurance
  if (
    btnId === 'delivery' ||
    /^(2|cod|delivery|cash on delivery|ඩිලිවරි|ඩිලිවරි විස්තර)[ ?!]*$/i.test(body)
  ) {
    return say(
      'details',
      '🚚 Free islandwide delivery across Sri Lanka (1–3 working days).\n💵 Cash on Delivery: Pay Rs. 9,799 only when your pack arrives at your doorstep.\n\nReady to reserve yours?',
      '🚚 දිවයින පුරා ඕනෑම ප්‍රදේශයකට නොමිලේ ඩිලිවරි (වැඩ කරන දින 1–3).\n💵 Cash on Delivery: භාණ්ඩ අතට ලැබුණු පසු රු. 9,799 ගෙවන්න.\n\nදැන්ම ඇණවුම් කරමුද?',
      { buttons: getButtons(lang, 'order_only') }
    )
  }

  // Step 2b: ANY other customer message/question (even on first message!) -> Smart FAQ / Gemini AI with clickable buttons
  return {
    stage: 'details',
    lang,
    needsAI: true,
    question: body,
    buttons: getButtons(lang, 'full')
  }
}
