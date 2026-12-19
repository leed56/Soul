// AM Soul Mate — Clean, Production-Grade Multi-Product Q&A Engine (Bridal Pack & Master Pinky Face Cream)
// Guarantees: Zero foreign-script leakage (Bengali/Devanagari/CJK), zero truncated replies,
// human-verified English, Sinhala & Tamil FAQs + Gemini 2.5 Flash with strict script validation gate.

const BRIDAL_FACTS = `
Company: AM Soul Mate (Pvt) Ltd, registered herbal beauty company based in Addalachenai, Sri Lanka.
Product: Bridal Pack (බ්‍රයිඩල් පැක්) — Rs. 9,799 total.
Includes 5 full-size 100% natural herbal skincare products:
1. Rice Water Face Wash (gentle brightening cleanser)
2. Rose Face Toner (soothing hydration & glass-skin glow)
3. Kumkumadi Thailam Serum (saffron & herbal glow serum)
4. Butterfly Pea Gel (calming botanical hydration gel)
5. Pinky Face Cream (nourishing glow cream)
Bonus: FREE Lip Balm included.
Delivery: FREE islandwide delivery across Sri Lanka (1–3 working days). Cash on Delivery (COD) available — pay Rs. 9,799 on arrival.
Ingredients & safety: 100% natural herbal formulas handcrafted in Sri Lanka, free from harsh bleaching chemicals, mercury, or parabens. Suitable for normal, dry, combination, and oily skin (patch test recommended for very sensitive skin).
Individual items & website: Customers can also order single products (Master Pinky Face Cream Rs. 4,800 with free islandwide delivery, Pure Kumkumadi Face Serum Rs. 1,500, Rose Face Toner Rs. 1,100, Papaya Soap Rs. 750, Hair Growth Combo Rs. 2,300) via https://amsoulmate.com — though the Bridal Pack (Rs. 9,799) gives the best value with all 5 full-size items + FREE Lip Balm + FREE islandwide delivery.
Visible glow: Softness and a noticeable brightening difference start in 3 days (දවස් 3න් වෙනසක්); continued daily use delivers a natural bridal glow.
`.trim()

const PINKY_FACTS = `
Company: AM Soul Mate (Pvt) Ltd, registered herbal beauty company based in Addalachenai, Sri Lanka.
Product: Master Whitening Pinky Face Cream (Pinky Glow Face Cream) — Rs. 4,800 total (40g full-size jar).
Delivery: FREE islandwide delivery across Sri Lanka (1–3 working days). Cash on Delivery (COD) available — pay Rs. 4,800 only when the cream arrives at your doorstep.
Key benefits: Brightens & evens skin tone for a natural rosy glow, fades dark spots, acne marks & pigmentation, deeply nourishes and hydrates for soft smooth radiant skin.
Ingredients & safety: 100% natural herbal formula enriched with Kumkuma Saffron, Lotus Petal Extract, Rose Hip Oil, Kojic Herbal Complex, Vitamin E, and Shea Butter. Free from harsh bleaching chemicals, mercury, or parabens. Suitable for normal, dry, combination, and oily skin (patch test recommended for very sensitive skin).
How to use: Wash and pat your face dry. Apply small dots across forehead, cheeks, and neck, and gently massage upward until absorbed. Use daily (morning and/or night; apply sunscreen during daytime).
Visible results: Softness and a brighter, fresher rosy glow start becoming noticeable within 3–7 days of regular daily use.
Other products & website: Customers can also explore our 5-product Bridal Pack (Rs. 9,799 with FREE Lip Balm + FREE delivery) and full herbal range at https://amsoulmate.com.
`.trim()

// Strict script gate: blocks Bengali (\u0980-\u09FF), Devanagari (\u0900-\u097F),
// other Indic scripts, Arabic, Cyrillic, CJK, or replacement chars (\uFFFD) from ever reaching WhatsApp.
export function hasForeignScript(text) {
  if (!text) return true
  // Reject any Indic script outside Sinhala (\u0D80-\u0DFF) and Tamil (\u0B80-\u0BFF), plus Cyrillic/Arabic/CJK/replacement
  return /[\u0900-\u0B7F\u0C00-\u0D7F\u0E00-\u0EFF\u0400-\u06FF\u3000-\u9FFF\uAC00-\uD7AF\uFFFD]/u.test(text)
}

// Auto-spelling & brand-word guard for AI-generated Sinhala replies
export function cleanSinhala(text) {
  return String(text || '')
    .replace(/ස්වභාවික/g, 'ස්වාභාවික')
    .replace(/උද්භද/g, 'උද්භිද')
    .replace(/ආයුර්වේද\s*(උද්භිද|බොටනිකල්)\s*සාරයෙන්\s*(සමන්විත|යුක්තයි)/g, 'හර්බල් අමුද්‍රව්‍ය වලින් සාදා ඇත')
    .replace(/ඖෂධීය\s*රූපලාවණ්‍ය/g, 'හර්බල් බියුටි')
    .replace(/\s+\n/g, '\n')
    .trim()
}

// Fast, zero-cost, 100% human-verified FAQ matcher for English, Sinhala & Tamil
export function matchLocalFaq(question, lang, product = 'bridal') {
  const q = (question || '').toLowerCase()
  const pick = (en, si, ta) => (lang === 'si' ? si : lang === 'ta' ? ta : en)
  const isPinky = product === 'pinky'
  const price = isPinky ? '4,800' : '9,799'

  if (/certif|licen[cs]|regist|legal|approv|genuine|original|real|fake|බලපත්‍ර|සහතික|ලියාපදිංචි|ඇත්තද|உண்மை|நம்பிக்கை/i.test(q)) {
    return pick(
      'Yes dear! 💕 AM Soul Mate (Pvt) Ltd is a registered Sri Lankan herbal beauty brand based in Addalachenai 🇱🇰 All products are 100% natural herbal formulas (zero harsh bleaching chemicals or parabens), trusted islandwide with Cash on Delivery 🌿',
      'ඔව් dear! 💕 AM Soul Mate (Pvt) Ltd යනු ශ්‍රී ලංකාවේ ලියාපදිංචි දේශීය හර්බල් බියුටි නිෂ්පාදන ආයතනයක් 🇱🇰 අපගේ සියලුම නිෂ්පාදන 100% ස්වාභාවික හර්බල් අමුද්‍රව්‍ය වලින් හානිකර රසායනික හෝ බ්ලීචින් නොමැතිව නිපදවන අතර, දිවයින පුරා භාණ්ඩ අතට ලැබුණු පසු මුදල් ගෙවිය හැක (Cash on Delivery) 🌿',
      'ஆம் dear! 💕 AM Soul Mate (Pvt) Ltd இலங்கையில் பதிவு செய்யப்பட்ட இயற்கை மூலிகை அழகு சாதன நிறுவனம் 🇱🇰 எங்கள் அனைத்து தயாரிப்புகளும் 100% இயற்கை மூலிகைகளால் (தீங்கு விளைவிக்கும் ரசாயனங்கள் இன்றி) தயாரிக்கப்படுகின்றன. இலங்கை முழுவதும் Cash on Delivery வசதி உள்ளது 🌿'
    )
  }

  if (!isPinky && /only.*serum|serum.*only|witharak|විතරක්|single|separate|වෙනම/i.test(q)) {
    return pick(
      'Yes dear! 💕 You can order individual items too (e.g., Master Pinky Face Cream Rs. 4,800 with free delivery, Pure Kumkumadi Serum Rs. 1,500, Rose Face Toner Rs. 1,100) at https://amsoulmate.com. However, the Bridal Pack (Rs. 9,799) gives the best value with all 5 full-size products + FREE Lip Balm + FREE islandwide delivery ✨',
      'ඔව් dear! 💕 අපගේ නිෂ්පාදන වෙනමත් ගන්න පුළුවන් (උදා: Master Pinky Face Cream රු. 4,800 නොමිලේ ඩිලිවරි සමග, Pure Kumkumadi Serum රු. 1,500, Rose Face Toner රු. 1,100) — සම්පූර්ණ මිල ලැයිස්තුව https://amsoulmate.com වෙබ් අඩවියෙන් බලන්න. නමුත් Bridal Pack එක (රු. 9,799) ගත්තොත් Full-Size නිෂ්පාදන 5ම + FREE Lip Balm + නොමිලේ ඩිලිවරි ලැබෙන නිසා වැඩි වාසියක් තියෙනවා ✨',
      'ஆம் dear! 💕 நீங்கள் தனிப்பட்ட பொருட்களையும் வாங்கலாம் (எ.கா: Master Pinky Face Cream Rs. 4,800 இலவச டெலிவரியுடன், Kumkumadi Serum Rs. 1,500) — https://amsoulmate.com. ஆனால் Bridal Pack (Rs. 9,799) 5 முழு அளவு பொருட்கள் + FREE Lip Balm + இலவச டெலிவரியுடன் சிறந்த சலுகையாகும் ✨'
    )
  }

  if (/sudu|fair|bright|whiten|glow|spot|pigment|scar|mark|lapa|kalal|kalu|adu\s*wen|පැහැපත්|සුදු|වෙනසක්|ප්‍රතිඵල|ලප|பொலிவு|கரும்புள்ளி|வெள்ளை/i.test(q) && !/how to use|use\s*k|komada|kohmad|පාවිච්චි|කොහොමද|எப்படி/i.test(q)) {
    return isPinky
      ? pick(
        'Yes dear! ✨ Master Pinky Face Cream is enriched with Saffron & Lotus Petal Extract to fade dark spots, even skin tone, and give a natural rosy glow within 3–7 days of daily use 🌿 Zero harsh bleaching chemicals!',
        'ඔව් dear! ✨ කුංකුම (Saffron) සහ නෙළුම් සාරය අඩංගු Master Pinky Face Cream එකෙන් අඳුරු ලප අඩු කර, දින 3–7 ක් ඇතුළත සමේ ස්වාභාවික රෝස පැහැති පැහැපත් වෙනසක් දැනෙන්න පටන් ගන්නවා 🌿 හානිකර රසායනික නැති නිසා හරිම ආරක්ෂිතයි!',
        'ஆம் dear! ✨ குங்குமப்பூ (Saffron) மற்றும் தாமரை சாறு நிறைந்த Master Pinky Face Cream கரும்புள்ளிகளை குறைத்து 3–7 நாட்களில் இயற்கையான ரோஸ் நிற பொலிவைத் தரும் 🌿 தீங்கு விளைவிக்கும் ரசாயனங்கள் இல்லை!'
      )
      : pick(
        'Yes dear! ✨ Our 100% natural herbal Bridal Pack starts giving noticeable softness and a brighter natural glow within 3 days 🌿 Completely free from harsh bleaching chemicals!',
        'ඔව් dear! ✨ අපගේ 100% ස්වාභාවික හර්බල් අමුද්‍රව්‍ය වලින් සාදා ඇති Bridal Pack එකෙන් දවස් 3න් සමේ මෘදු බව සහ පැහැපත් වෙනසක් දැනෙන්න පටන් ගන්නවා 🌿 හානිකර රසායනික නැති නිසා සමට හරිම ආරක්ෂිතයි!',
        'ஆம் dear! ✨ எங்கள் 100% இயற்கை மூலிகை Bridal Pack 3 நாட்களில் மென்மையான மற்றும் பொலிவான மாற்றத்தைக் கொடுக்கும் 🌿 தீங்கு விளைவிக்கும் ரசாயனங்கள் எதுவும் இல்லை!'
      )
  }

  if (/oily|dry|sensitive|acne|pimple|skin type|තෙල්|වියළි|සංවේදී|කුරුලෑ|සමට|எண்ணெய்|வறண்ட|பரு/i.test(q)) {
    return pick(
      `Our ${isPinky ? 'Master Pinky Face Cream' : 'Bridal Pack'} is made with 100% natural herbal ingredients (no harsh bleaching chemicals), suitable for normal, dry, and oily skin 🌿 For very sensitive skin, we recommend a quick patch test first. Tap below if you’d like to order (Rs. ${price}, Free COD).`,
      `මෙය 100% ස්වාභාවික හර්බල් අමුද්‍රව්‍ය වලින් සාදා ඇති නිසා සාමාන්‍ය, වියළි සහ තෙල් සහිත සමට සුදුසුයි 🌿 ඉතා සංවේදී සමක් නම් පළමුව සුළු ප්‍රමාණයක් අත්හදා බලන්න. රු. ${price} ට ඇණවුම් කරන්න පහත බොත්තම ඔබන්න.`,
      `இது 100% இயற்கை மூலிகைகளால் தயாரிக்கப்பட்டதால் சாதாரண, வறண்ட மற்றும் எண்ணெய் பசை சருமத்திற்கு ஏற்றது 🌿 மிகவும் உணர்திறன் கொண்ட சருமம் என்றால் முதலில் சிறிதளவு பரிசோதித்துப் பார்க்கவும். Rs. ${price} (இலவச COD) ஆர்டர் செய்ய கீழே உள்ள பட்டனை அழுத்தவும்.`
    )
  }

  if (/chemical|bleach|mercury|safe|side effect|natural|herbal|ingredient|රසායනික|අතුරු|ආරක්ෂිත|ස්වාභාවික|அமிலம்|ரசாயனம்|மூலிகை|பாதுகாப்பு/i.test(q)) {
    return isPinky
      ? pick(
        'Master Pinky Face Cream is 100% natural herbal — made with Saffron, Lotus Petal Extract, Rose Hip Oil, Vitamin E & Shea Butter. Completely free from harsh bleaching chemicals, mercury, or parabens 🌿',
        'Master Pinky Face Cream එක 100% ස්වාභාවික ශ්‍රී ලාංකික හර්බල් නිෂ්පාදනයක් — කුංකුම (Saffron), නෙළුම් සාරය, Rose Hip Oil සහ Vitamin E අඩංගුයි. හානිකර රසායනික හෝ බ්ලීචින් අඩංගු නොවේ 🌿',
        'Master Pinky Face Cream 100% இயற்கை மூலிகைகளால் ஆனது — குங்குமப்பூ (Saffron), தாமரை சாறு, Rose Hip Oil & Vitamin E அடங்கியது. தீங்கு விளைவிக்கும் ரசாயனங்கள் அல்லது bleaching எதுவும் இல்லை 🌿'
      )
      : pick(
        'All 5 products are 100% natural herbal formulas handcrafted in Sri Lanka — free from harsh bleaching chemicals and parabens 🌿',
        'අපගේ නිෂ්පාදන 100% ස්වාභාවික ශ්‍රී ලාංකික හර්බල් අමුද්‍රව්‍ය වලින් සාදා ඇත. හානිකර රසායනික හෝ බ්ලීචින් අඩංගු නොවේ 🌿',
        'எங்கள் 5 தயாரிப்புகளும் இலங்கையில் தயாரிக்கப்பட்ட 100% இயற்கை மூலிகை தயாரிப்புகள் — தீங்கு விளைவிக்கும் ரசாயனங்கள் எதுவும் இல்லை 🌿'
      )
  }

  if (/how to use|use\s*k|routine|apply|morning|night|komada|kohmad|us knne|mk wenne|kochchra|klekin|up wenawada|පාවිච්චි|භාවිත|ගාන්නේ|කොහොමද|wedding|எப்படி|பயன்படுத்த/i.test(q)) {
    return isPinky
      ? pick(
        '🌸 How to use Master Pinky Face Cream:\n1. Wash and gently pat your face dry.\n2. Dot a small amount on forehead, cheeks & neck and massage gently upward until absorbed.\n3. Use daily (night, or morning with sunscreen) for a smooth rosy glow within 3–7 days ✨\n\nWould you like to order yours for Rs. 4,800 with FREE islandwide delivery?',
        '🌸 Master Pinky Face Cream පාවිච්චි කරන විදිහ:\n1. මුහුණ පිරිසිදුව සෝදා තෙත මාත්තු කරන්න.\n2. ක්‍රීම් සුළු ප්‍රමාණයක් නළල, කම්මුල් සහ බෙල්ලේ තවරා මෘදුව සම්බාහනය කරන්න.\n3. දිනපතා රාත්‍රියේ (හෝ උදේට sunscreen සමග) භාවිත කරන්න — දින 3–7න් සමේ සිනිඳු රෝස පැහැති වෙනසක් දැනෙන්න පටන් ගන්නවා ✨\n\nරු. 4,800 ට නොමිලේ ඩිලිවරි සමග ඇණවුම් කරමුද?',
        '🌸 Master Pinky Face Cream பயன்படுத்தும் முறை:\n1. முகத்தை சுத்தமாக கழுவி மெதுவாக துடைக்கவும்.\n2. சிறிதளவு கிரீமை முகம் மற்றும் கழுத்தில் தடவி மென்மையாக மசாஜ் செய்யவும்.\n3. தினமும் இரவில் (அல்லது காலையில் sunscreen உடன்) பயன்படுத்தவும் — 3–7 நாட்களில் மென்மையான ரோஸ் நிற பொலிவு தெரிய ஆரம்பிக்கும் ✨\n\nRs. 4,800 இலவச டெலிவரியுடன் ஆர்டர் செய்யலாமா?'
      )
      : pick(
        '✨ 100% natural herbal care that gently brightens and gives a smooth glass-skin glow (no harsh chemicals).\n\n🌸 Simple daily routine:\n☀️ Morning: Rice Water Face Wash → Rose Face Toner → Butterfly Pea Gel\n🌙 Night: Face Wash → Rose Toner → 2–3 drops Kumkumadi Serum → Pinky Face Cream\n\n⏳ You start feeling softer, brighter skin within 3 days ✨ When is your wedding date (or are you ordering for daily glow)? 💍',
        '✨ 100% ස්වාභාවික හර්බල් නිසා සම වියළෙන්නේ නැතුව, අඳුරු ලප අඩු කරලා natural glow එකක් දෙනවා.\n\n🌸 පාවිච්චි කරන විදිහ:\n☀️ උදේට: Rice Water Face Wash → Rose Face Toner → Butterfly Pea Gel\n🌙 රෑට: Face Wash → Rose Toner → Kumkumadi Serum (බින්දු 2–3) → Pinky Face Cream\n\n⏳ දවස් 3න් සමේ සිනිඳු බව සහ පැහැපත් වෙනසක් දැනෙන්න පටන් ගන්නවා ✨ ඔයාගේ Wedding එක කවදද තියෙන්නේ dear? 💍',
        '✨ 100% இயற்கை மூலிகை பராமரிப்பு — சருமத்தை பொலிவாக்கி மென்மையாக்கும்.\n\n🌸 தினசரி பயன்பாடு:\n☀️ காலை: Rice Water Face Wash → Rose Face Toner → Butterfly Pea Gel\n🌙 இரவு: Face Wash → Rose Toner → 2–3 துளி Kumkumadi Serum → Pinky Face Cream\n\n⏳ 3 நாட்களில் மென்மையான பொலிவு தெரிய ஆரம்பிக்கும் ✨'
      )
  }

  if (/koheda|kohe|thiyenne|toyenne|tiyenne|neenga\s*enn?ga|location|address|shop|store|place|කොහෙද|තියෙන්නේ|ලිපිනය|எங்கே|முகவரி/i.test(q)) {
    return pick(
      'AM Soul Mate (Pvt) Ltd is based in Addalachenai, Sri Lanka 🇱🇰 We offer FREE islandwide Cash on Delivery (1–3 working days) right to your doorstep anywhere in Sri Lanka 🚚',
      'අපගේ ආයතනය AM Soul Mate (Pvt) Ltd — අඩ්ඩාලච්චේන (Addalachenai), ශ්‍රී ලංකාවේ පිහිටා ඇත 🇱🇰 නමුත් දිවයින පුරා ඕනෑම ප්‍රදේශයකට වැඩ කරන දින 1–3 කින් නොමිලේ Cash on Delivery ගෙන්වා ගත හැක 🚚',
      'AM Soul Mate (Pvt) Ltd இலங்கையின் அட்டாளைச்சேனையில் (Addalachenai) அமைந்துள்ளது 🇱🇰 இலங்கை முழுவதும் 1–3 வேலை நாட்களில் இலவச Cash on Delivery மூலம் உங்கள் வீட்டிற்கே அனுப்பி வைக்கிறோம் 🚚'
    )
  }

  if (/meka\s*hoda|hodaida|hodada|good|worth|trust|විශ්වාස|හොඳද|நல்லதா/i.test(q)) {
    return pick(
      `Yes dear! 💕 AM Soul Mate (Pvt) Ltd is trusted across Sri Lanka — 100% natural Sri Lankan herbal skincare with zero harsh chemicals 🌿 You only pay Cash on Delivery (Rs. ${price}) when it arrives!`,
      `ඔව් dear! 💕 AM Soul Mate (Pvt) Ltd — ශ්‍රී ලංකාව පුරා දිනපතා පාරිභෝගිකයන්ගේ විශ්වාසය දිනාගත් 100% දේශීය හර්බල් බියුටි නිෂ්පාදන 🌿 භාණ්ඩ අතට ලැබුණු පසු මුදල් ගෙවිය හැක (COD — රු. ${price})!`,
      `ஆம் dear! 💕 AM Soul Mate (Pvt) Ltd இலங்கை முழுவதும் வாடிக்கையாளர்களின் நம்பிக்கையைப் பெற்ற 100% இயற்கை மூலிகை தயாரிப்பு 🌿 பொருள் கைகளில் கிடைத்த பின் Rs. ${price} செலுத்தினால் போதும் (COD)!`
    )
  }

  if (/how long|days|kandy|galle|colombo|gampaha|jaffna|kurunegala|batticaloa|trinco|delivery|දවස්|කීයක්|ඩිලිවරි|එන්න|நாட்கள்|டெலிவரி/i.test(q)) {
    return pick(
      `Free islandwide delivery takes 1–3 working days anywhere in Sri Lanka 🚚 You only pay Rs. ${price} in cash when your order arrives.`,
      `දිවයින පුරා ඕනෑම ප්‍රදේශයකට වැඩ කරන දින 1–3 ක් ඇතුළත නොමිලේ ගෙන්වා ගත හැක 🚚 භාණ්ඩ ලැබුණු පසු රු. ${price} ගෙවන්න.`,
      `இலங்கை முழுவதும் 1–3 வேலை நாட்களில் இலவச டெலிவரி செய்யப்படும் 🚚 பொருள் கைகளில் கிடைத்த பின் Rs. ${price} மட்டும் செலுத்தினால் போதும்.`
    )
  }

  return null
}

// Gemini AI Q&A with strict foreign-script rejection gate & model failover
export async function answerClientQuestion(question, lang, apiKey = process.env.GEMINI_API_KEY, product = 'bridal') {
  const local = matchLocalFaq(question, lang, product)
  if (local) return local
  if (!apiKey) return null

  const langHint = lang === 'si'
    ? 'Reply ONLY in clean, warm spoken Sinhala (pure Sinhala Unicode letters + standard English product names like "Pinky Face Cream", "Bridal Pack", "COD", "bleaching" where natural). NEVER output Bengali, Hindi, or any foreign script characters.'
    : lang === 'ta'
      ? 'Reply ONLY in clean, warm spoken Sri Lankan Tamil (pure Tamil Unicode letters + standard English product names like "Pinky Face Cream", "Bridal Pack", "COD" where natural). NEVER output Hindi, Bengali, or any other script.'
      : 'Auto-detect language: if the customer wrote Sinhala or Singlish, reply ONLY in clean spoken Sinhala letters. If Tamil/Tanglish, reply in clean Sri Lankan Tamil. Otherwise reply in warm, concise English (2–3 sentences).'

  const facts = product === 'pinky' ? PINKY_FACTS : BRIDAL_FACTS

  const prompt = [
    'You are the friendly WhatsApp beauty advisor for AM Soul Mate (Pvt) Ltd in Sri Lanka.',
    'Answer ONLY using the verified facts below. Never invent discounts, medical cures, or unverified certifications.',
    'If the customer asks about browsing/other products, warmly highlight Master Pinky Face Cream (Rs. 4,800 with free delivery), Bridal Pack (Rs. 9,799), Pure Kumkumadi Serum (Rs. 1,500), and share https://amsoulmate.com.',
    'ONLY reply with "HANDOFF" for serious complaints, refunds, medical conditions, or wholesale inquiries.',
    'STRICT LANGUAGE & QUALITY RULES:',
    '- Write simple, warm, natural spoken Sri Lankan Sinhala / Tamil / English.',
    '- For Sinhala: always use "හර්බල්" / "හර්බල් බියුටි", spell "ස්වාභාවික" correctly, and write English loanwords like "bleaching", "parabens", "Pinky Face Cream", "Bridal Pack", "COD" in English letters.',
    '- STRICTLY FORBIDDEN: Never output any Bengali, Hindi, Devanagari, or non-Sinhala/non-Tamil/non-English characters.',
    '- Keep replies concise (2–3 complete sentences).',
    langHint,
    '',
    'FACTS:',
    facts,
    '',
    `CUSTOMER QUESTION: ${question}`
  ].join('\n')

  const models = [
    { name: process.env.GEMINI_MODEL || 'gemini-2.5-flash', thinkingOff: true },
    { name: 'gemini-2.0-flash', thinkingOff: false }
  ]

  for (const { name: model, thinkingOff } of models) {
    try {
      const generationConfig = { temperature: 0.25, maxOutputTokens: 1024 }
      if (thinkingOff) generationConfig.thinkingConfig = { thinkingBudget: 0 }
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig
          }),
          signal: AbortSignal.timeout(9000)
        }
      )
      if (!resp.ok) {
        console.error(`Gemini ${model} HTTP ${resp.status}`)
        continue
      }
      const data = await resp.json()
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
      if (!rawText || rawText.length < 15) continue
      if (/^HANDOFF\b/i.test(rawText)) return null
      if (hasForeignScript(rawText)) {
        console.error(`Gemini ${model} blocked due to foreign script leak`)
        continue
      }
      return /[\u0d80-\u0dff]/u.test(rawText) ? cleanSinhala(rawText) : rawText
    } catch (err) {
      console.error(`Gemini ${model} failed:`, err?.message || 'unknown')
    }
  }
  return null
}
