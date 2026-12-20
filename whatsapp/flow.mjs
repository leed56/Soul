// AM Soul Mate — Multi-Product 4-Step English, Sinhala & Tamil WhatsApp Closing Flow
// Bridal Pack (Rs. 9,799) Ad IDs: 120251006492950585 (si), 120251006492840585 (en)
// Pinky Face Cream (Rs. 4,800) Ad IDs: 120251050952580585 (en video), 120251050167620585 (en), 120251050167820585 (si), 120251050168080585 (ta)
const ads = new Map([
  ['120251006492950585', { product: 'bridal', lang: 'si' }],
  ['120251006492840585', { product: 'bridal', lang: 'en' }],
  ['120251050952580585', { product: 'pinky', lang: 'en' }],
  ['120251050167620585', { product: 'pinky', lang: 'en' }],
  ['120251050167820585', { product: 'pinky', lang: 'si' }],
  ['120251050168080585', { product: 'pinky', lang: 'ta' }]
])

export const PRODUCT_LABELS = {
  bridal: 'Bridal Pack (Rs. 9,799)',
  pinky: 'Master Pinky Face Cream (Rs. 4,800)'
}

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
  if (lang === 'ta') {
    if (mode === 'order_only') {
      return [
        { id: 'order', title: 'ஆர்டர் செய்யவும்' },
        { id: 'human', title: 'எங்களை தொடர்பு' }
      ]
    }
    return [
      { id: 'order', title: 'ஆர்டர் செய்யவும்' },
      { id: 'delivery', title: 'டெலிவரி விவரம்' },
      { id: 'human', title: 'எங்களை தொடர்பு' }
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

function resolveStage(product, baseStage) {
  if (baseStage === 'order' || baseStage === 'manual') return baseStage
  return product === 'pinky' ? `pinky:${baseStage}` : baseStage
}

function getBaseStage(stage) {
  if (!stage) return null
  return stage.startsWith('pinky:') ? stage.slice(6) : stage
}

export function reply(state, m) {
  const { btnId, body } = extractInput(m)
  const ad = ads.get(m?.referral?.source_id)

  // Detect product from Ad referral, explicit product keywords, or active chat state
  const mentionsPinky = /\b(pinky|pink\s*cream|master\s*whitening|face\s*cream|4,?800)\b|පින්කි|பிங்கி/i.test(body)
  const mentionsBridal = /\b(bridal|9,?799)\b|බ්‍රයිඩල්|பிரைடல்/i.test(body)
  let product = state?.stage?.startsWith('pinky:') ? 'pinky' : 'bridal'
  if (ad?.product) product = ad.product
  else if (mentionsPinky && !mentionsBridal) product = 'pinky'
  else if (mentionsBridal) product = 'bridal'

  // Detect Sinhala/Singlish, Tamil/Tanglish, or clean English dynamically per message
  const hasSinhala = /[\u0d80-\u0dff]/u.test(body)
  const hasTamil = /[\u0b80-\u0bff]/u.test(body)
  const singlish = /\b(koh?ma?da?|kohmd|koheda|thiyenne|thiyena|tiynee|toyenne|tiyenne|aluth|monawada|monada|badu|meka|hodaida|hodada|hoda|sudu|kalui|lapa|kurula|kiyada|keeyada|gana|ganna|oni|one|wistara|wisthara|pawichchi|use\s*karan|dawas|sathi|muna|sama|wenne|wenawada|wenawa|mage|mata|oya|oyala|eka|thiyenawa|nadda|puluvanda|puluwanda|lankawa|ewanna|denna|karanna|akka|nangi|aththada|da)\b/i.test(body)
  const tanglish = /\b(vanakkam|evvalavu|evlo|eppadi|epdi|vendam|venum|neenga|ennga|enga|unga|kidaikkuma|nalla|irukka|irukku|enna|sollunga|anuppunga)\b/i.test(body)
  const isClearEnglish = /^[a-z0-9\s.,?!'"-]+$/i.test(body) && !singlish && !tanglish && /[a-z]{2,}/i.test(body)

  const currentBase = getBaseStage(state?.stage)

  let lang = state?.lang || ad?.lang || 'en'
  if (hasSinhala || singlish) lang = 'si'
  else if (hasTamil || tanglish) lang = 'ta'
  else if (ad?.lang) lang = ad.lang
  else if (isClearEnglish && !btnId && currentBase !== 'address') lang = 'en'

  const pick = (en, si, ta) => (lang === 'si' ? si : lang === 'ta' ? ta : en)
  const say = (baseStage, en, si, ta, extra = {}) => ({
    stage: resolveStage(product, baseStage),
    lang,
    product,
    productLabel: PRODUCT_LABELS[product],
    text: pick(en, si, ta),
    ...extra
  })

  // Allow fresh greetings, explicit product mentions, or buttons even after an earlier order/handoff/optout
  const isRestart = /^(hi|hello|hey|bridal|බ්‍රයිඩල්|pinky|පින්කි|menu|details|start|koh?ma?da?|kohmd|ආයුබෝවන්|හෙලෝ|vanakkam|வணக்கம்)/i.test(body) || Boolean(ad) || mentionsPinky || mentionsBridal
  if ((currentBase === 'order' || currentBase === 'manual' || currentBase === 'optout') && !['order', 'delivery'].includes(btnId) && !isRestart) return

  // Explicit opt-out (permanently tracked as 'optout' so promotional broadcasts auto-skip)
  if (/^(stop|unsubscribe|නවත්වන්න|நிறுத்து)$/i.test(body)) return { stage: 'optout', lang, product }

  const human = () => say(
    'manual',
    'Our beauty team will take it from here and reply to you shortly 💕',
    'අපේ කණ්ඩායම ඉක්මනින්ම ඔබට මෙහිදී පිළිතුරු දෙයි 💕',
    'எங்கள் அழகு ஆலோசனைக் குழு விரைவில் உங்களுக்கு இங்கு பதிலளிக்கும் 💕'
  )

  if (!body && !btnId) return human()
  if (btnId === 'human' || body === '3' || /human|agent|staff|කෙනෙක්|කණ්ඩායම අමතන්න|எங்களை தொடர்பு/i.test(body)) {
    return human()
  }

  // Step 1: Product Offer + Trust + Interactive Buttons
  const offer = product === 'pinky'
    ? say(
      'details',
      'AM Soul Mate Master Pinky Face Cream 🌸 Rs. 4,800\n100% Natural Herbal Skincare • Handcrafted in Sri Lanka\n\n✨ Key Benefits:\n• Brightens & evens skin tone for a natural rosy glow\n• Fades dark spots, blemishes & pigmentation\n• Enriched with Saffron, Lotus Petal Extract & Vitamin E\n• Safe for all skin types (zero harsh bleaching chemicals)\n\n🚚 FREE Islandwide Delivery (1–3 working days)\n💵 Pay Cash on Delivery (COD)\n\nTap a button below (or reply 1 to order, 2 for delivery details, 3 for our team).',
      'AM Soul Mate Master Pinky Face Cream 🌸 රු. 4,800/=\n100% දේශීය ස්වාභාවික හර්බල් බියුටි නිෂ්පාදනයක් 🌿\n\n✨ ප්‍රධාන ප්‍රතිලාභ:\n• සම පැහැපත් කර ස්වාභාවික රෝස පැහැති දීප්තියක් ලබා දෙයි\n• අඳුරු ලප සහ කැළැල් අඩු කරයි\n• කුංකුම (Saffron), නෙළුම් සාරය සහ Vitamin E අඩංගුයි\n• සියලුම සම වර්ග සඳහා සුදුසුයි (හානිකර රසායනික නැත)\n\n🚚 දිවයින පුරා නොමිලේ ඩිලිවරි (වැඩ කරන දින 1–3)\n💵 භාණ්ඩ අතට ලැබුණු පසු මුදල් ගෙවන්න (COD)\n\nපහත බොත්තමක් ඔබන්න (හෝ ඇණවුම් කරන්න 1, ඩිලිවරි විස්තර සඳහා 2, අපේ කණ්ඩායම සඳහා 3 එවන්න).',
      'AM Soul Mate Master Pinky Face Cream 🌸 Rs. 4,800/=\n100% இயற்கை மூலிகை சரும பராமரிப்பு • இலங்கையில் தயாரிக்கப்பட்டது 🌿\n\n✨ முக்கிய நன்மைகள்:\n• இயற்கையான ரோஸ் நிற பொலிவான சருமத்தை தரும்\n• கரும்புள்ளிகள் மற்றும் நிறமாற்றத்தை குறைக்கும்\n• குங்குமப்பூ (Saffron), தாமரை சாறு & Vitamin E நிறைந்தது\n• அனைத்து சரும வகைகளுக்கும் பாதுகாப்பானது\n\n🚚 இலங்கை முழுவதும் இலவச டெலிவரி (1–3 வேலை நாட்கள்)\n💵 கைகளில் கிடைத்த பின் பணம் செலுத்தலாம் (COD)\n\nகீழே உள்ள பட்டனை அழுத்தவும் (அல்லது ஆர்டர் செய்ய 1, டெலிவரி விவரத்திற்கு 2, எங்கள் குழுவிற்கு 3 அனுப்பவும்).',
      { buttons: getButtons(lang, 'full') }
    )
    : say(
      'details',
      'AM Soul Mate Bridal Pack 💕 Rs. 9,799\n100% Natural Herbal Skincare • Handcrafted in Sri Lanka\n\nIncludes 5 Full-Size Products:\n• Rice Water Face Wash\n• Rose Face Toner\n• Kumkumadi Thailam Serum\n• Butterfly Pea Gel\n• Pinky Face Cream\n\n🎁 FREE Lip Balm + FREE Islandwide Delivery\n💵 Pay Cash on Delivery (COD)\n\nTap a button below (or reply 1 to order, 2 for delivery details, 3 for our team).',
      'AM Soul Mate බ්‍රයිඩල් පැක් එක 💕 රු. 9,799/=\n100% දේශීය හර්බල් බියුටි නිෂ්පාදන 🌿\n\nFull-Size නිෂ්පාදන 5ක් ඇතුළත්:\n• Rice Water Face Wash\n• Rose Face Toner\n• Kumkumadi Thailam Serum\n• Butterfly Pea Gel\n• Pinky Face Cream\n\n🎁 FREE Lip Balm + දිවයින පුරා නොමිලේ ඩිලිවරි\n💵 භාණ්ඩ ලැබුණු පසු මුදල් ගෙවන්න (COD)\n\nපහත බොත්තමක් ඔබන්න (හෝ ඇණවුම් කරන්න 1, ඩිලිවරි විස්තර සඳහා 2, අපේ කණ්ඩායම සඳහා 3 එවන්න).',
      'AM Soul Mate Bridal Pack 💕 Rs. 9,799/=\n100% இயற்கை மூலிகை சரும பராமரிப்பு 🌿\n\n5 முழு அளவு பொருட்கள்:\n• Rice Water Face Wash\n• Rose Face Toner\n• Kumkumadi Thailam Serum\n• Butterfly Pea Gel\n• Pinky Face Cream\n\n🎁 FREE Lip Balm + இலங்கை முழுவதும் இலவச டெலிவரி\n💵 கைகளில் கிடைத்த பின் பணம் செலுத்தலாம் (COD)\n\nகீழே உள்ள பட்டனை அழுத்தவும் (ஆர்டர் செய்ய 1, டெலிவரிக்கு 2, குழுவிற்கு 3 அனுப்பவும்).',
      { buttons: getButtons(lang, 'full') }
    )

  // Step 4: Capture Address & Confirm Order (if already in 'address' stage)
  if (currentBase === 'address' && !ad) {
    if (/cancel|no|එපා|නෑ|வேண்டாம்/i.test(body)) return human()
    const looksLikeQuestion =
      /[?？]/.test(body) ||
      /\b(how|what|where|when|is it|can i|safe|chemical|bleach|oily|dry|sensitive|acne|pimple|neenga|ennga|enga|enna|epdi|eppadi|evlo|evvalavu|nalla|irukka|koheda|komada|kohmad|kiyada|keeyada|sudu|hodaida|hodada|walata|lapa|puluwanda|puluvanda|dawas|gana|pawichchi|කොහොමද|කොහෙද|හොඳද|දවස්|ලප|එපා|எப்படி|எவ்வளவு|எங்கே|நல்லதா)\b/i.test(body)
    const words = body.split(/[\s,]+/).filter(Boolean)
    const looksLikeAddress = body.length >= 15 && words.length >= 3 && !looksLikeQuestion

    if (!looksLikeAddress) {
      return {
        stage: resolveStage(product, 'address'),
        lang,
        product,
        productLabel: PRODUCT_LABELS[product],
        needsAI: true,
        question: body,
        buttons: getButtons(lang, 'order_only')
      }
    }
    return product === 'pinky'
      ? say(
        'order',
        'Thank you! 💕 We have received your Master Pinky Face Cream (Rs. 4,800 • Free Islandwide COD) order details. Our team will verify your address and confirm dispatch right here shortly.',
        'බොහොම ස්තුතියි! 💕 ඔබගේ Master Pinky Face Cream (රු. 4,800 • දිවයින පුරා නොමිලේ COD) ඇණවුම් විස්තර අපට ලැබුණා. අපේ කණ්ඩායම ලිපිනය පරීක්ෂා කර භාණ්ඩ යැවීමට පෙර මෙහිදී තහවුරු කරයි.',
        'மிக்க நன்றி! 💕 உங்கள் Master Pinky Face Cream (Rs. 4,800 • இலவச டெலிவரி COD) ஆர்டர் விவரங்கள் கிடைத்துவிட்டன. எங்கள் குழு முகவரியை சரிபார்த்து விரைவில் அனுப்புவதை உறுதிப்படுத்தும்.',
        { orderDetails: body }
      )
      : say(
        'order',
        'Thank you! 💕 We have received your Bridal Pack (Rs. 9,799 • Free COD + Free Lip Balm) details. Our team will verify your address and confirm dispatch right here shortly.',
        'බොහොම ස්තුතියි! 💕 ඔබගේ බ්‍රයිඩල් පැක් (රු. 9,799 • නොමිලේ ඩිලිවරි + FREE Lip Balm) විස්තර අපට ලැබුණා. අපේ කණ්ඩායම ලිපිනය පරීක්ෂා කර භාණ්ඩ යැවීමට පෙර මෙහිදී තහවුරු කරයි.',
        'மிக்க நன்றி! 💕 உங்கள் Bridal Pack (Rs. 9,799 • இலவச COD + FREE Lip Balm) ஆர்டர் விவரங்கள் கிடைத்துவிட்டன. எங்கள் குழு முகவரியை சரிபார்த்து விரைவில் உறுதிப்படுத்தும்.',
        { orderDetails: body }
      )
  }

  // Step 3: Explicit Order Intent -> Ask for Name & Full Delivery Address
  if (
    btnId === 'order' ||
    (state && /^(1|order|order now|yes|buy|ඇණවුම් කරන්න|ඕඩර් කරන්න|ගන්න ඕන|ඔව්|ஆர்டர் செய்யவும்|ஆர்டர்|ஆம்)$/i.test(body))
  ) {
    return product === 'pinky'
      ? say(
        'address',
        'Wonderful! To reserve your Master Pinky Face Cream (Rs. 4,800 • FREE Islandwide Delivery • COD), please send your:\n• Full Name\n• Full Delivery Address (including Town/District)\n• Backup Phone Number (optional)\n\nin one message 👇',
        'ඉතා හොඳයි! ඔබගේ Master Pinky Face Cream (රු. 4,800 • දිවයින පුරා නොමිලේ ඩිලිවරි • COD) ඇණවුම වෙන් කරගැනීමට කරුණාකර:\n• සම්පූර්ණ නම\n• නගරය/දිස්ත්‍රික්කය ඇතුළු සම්පූර්ණ ලිපිනය\n• අමතර දුරකථන අංකයක් (තිබේ නම්)\n\nඑකම පණිවිඩයකින් එවන්න 👇',
        'அருமை! உங்கள் Master Pinky Face Cream (Rs. 4,800 • இலவச டெலிவரி • COD) ஆர்டரை உறுதி செய்ய, தயவுசெய்து உங்கள்:\n• முழுப் பெயர்\n• முழு முகவரி (நகரம்/மாவட்டம் உட்பட)\n• மாற்று தொலைபேசி எண் (விருப்பம்)\n\nஒரே செய்தியில் அனுப்பவும் 👇'
      )
      : say(
        'address',
        'Wonderful! To reserve your Bridal Pack (Rs. 9,799 • Free Lip Balm • Free COD), please send your:\n• Full Name\n• Full Delivery Address (including Town/District)\n• Backup Phone Number (optional)\n\nin one message 👇',
        'ඉතා හොඳයි! ඔබගේ බ්‍රයිඩල් පැක් (රු. 9,799 • FREE Lip Balm • නොමිලේ ඩිලිවරි) ඇණවුම වෙන් කරගැනීමට කරුණාකර:\n• සම්පූර්ණ නම\n• නගරය/දිස්ත්‍රික්කය ඇතුළු සම්පූර්ණ ලිපිනය\n• අමතර දුරකථන අංකයක් (තිබේ නම්)\n\nඑකම පණිවිඩයකින් එවන්න 👇',
        'அருமை! உங்கள் Bridal Pack (Rs. 9,799 • FREE Lip Balm • இலவச COD) ஆர்டரை உறுதி செய்ய, தயவுசெய்து உங்கள்:\n• முழுப் பெயர்\n• முழு முகவரி (நகரம்/மாவட்டம் உட்பட)\n• மாற்று தொலைபேசி எண் (விருப்பம்)\n\nஒரே செய்தியில் அனுப்பவும் 👇'
      )
  }

  // Entry from Ad, simple greeting, or explicit details/price request -> Step 1 Offer
  const isGreeting = /^(hi|hello|hey|hi\s+how\s+are\s+you|how\s+are\s+you|good\s*(morning|afternoon|evening)|koh?ma?da?|kohmd|ආයුබෝවන්|හෙලෝ|vanakkam|வணக்கம்)[?!.\s]*$/i.test(body)
  const isOfferTrigger =
    Boolean(ad) ||
    isGreeting ||
    /^(bridal\s*pack|බ්‍රයිඩල්\s*පැක්|pinky(\s*face)?\s*cream|details|price|menu|විස්තර|මිල|kiyada|keeyada|gana\s*kiyada|விலை|விவரம்)[?!.\s]*$/i.test(body) ||
    (mentionsPinky && /order|details|price|send|විස්තර|මිල|விவரம்|விவரங்கள்|விலை|free delivery|නොමිලේ|இலவச/i.test(body))

  if (isOfferTrigger) {
    return offer
  }

  // Step 2a: Delivery & COD Reassurance
  if (
    btnId === 'delivery' ||
    /^(2|cod|delivery|cash on delivery|ඩිලිවරි|ඩිලිවරි විස්තර|டெலிவரி|டெலிவரி விவரம்)[ ?!]*$/i.test(body)
  ) {
    const priceText = product === 'pinky' ? '4,800' : '9,799'
    return say(
      'details',
      `🚚 Free islandwide delivery across Sri Lanka (1–3 working days).\n💵 Cash on Delivery: Pay Rs. ${priceText} only when your order arrives at your doorstep.\n\nReady to reserve yours?`,
      `🚚 දිවයින පුරා ඕනෑම ප්‍රදේශයකට නොමිලේ ඩිලිවරි (වැඩ කරන දින 1–3).\n💵 Cash on Delivery: භාණ්ඩ අතට ලැබුණු පසු රු. ${priceText} ගෙවන්න.\n\nදැන්ම ඇණවුම් කරමුද?`,
      `🚚 இலங்கை முழுவதும் இலவச டெலிவரி (1–3 வேலை நாட்கள்).\n💵 Cash on Delivery: பொருள் உங்கள் கைகளில் கிடைத்த பின் Rs. ${priceText} மட்டும் செலுத்தினால் போதும்.\n\nஇப்போதே ஆர்டர் செய்யலாமா?`,
      { buttons: getButtons(lang, 'order_only') }
    )
  }

  // Step 2b: ANY other customer message/question -> Smart FAQ / Gemini AI with clickable buttons
  return {
    stage: resolveStage(product, 'details'),
    lang,
    product,
    productLabel: PRODUCT_LABELS[product],
    needsAI: true,
    question: body,
    buttons: getButtons(lang, 'full')
  }
}
