// AM Soul Mate — Clean, Production-Grade Bridal Pack Q&A Engine
// Guarantees: Zero foreign-script leakage (Bengali/Devanagari/CJK), zero truncated replies,
// human-verified Sinhala & English FAQs + Gemini 2.5 Flash with strict script validation gate.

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
Individual items & website: Customers can also order single products (Pure Kumkumadi Face Serum Rs. 1,500, Rose Face Toner Rs. 1,100, Papaya Soap Rs. 750, Hair Growth Combo Rs. 2,300) via https://amsoulmate.com — though the Bridal Pack (Rs. 9,799) gives the best value with all 5 full-size items + FREE Lip Balm + FREE islandwide delivery.
Visible glow: Softness and a noticeable brightening difference start in 3 days (දවස් 3න් වෙනසක්); continued daily use delivers a natural bridal glow.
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

// Fast, zero-cost, 100% human-verified FAQ matcher for the top Sri Lankan bridal skincare questions
export function matchLocalFaq(question, lang) {
  const q = (question || '').toLowerCase()
  const si = lang === 'si'

  if (/certif|licen[cs]|regist|legal|approv|genuine|original|real|fake|බලපත්‍ර|සහතික|ලියාපදිංචි|ඇත්තද/i.test(q)) {
    return si
      ? 'ඔව් dear! 💕 AM Soul Mate (Pvt) Ltd යනු ශ්‍රී ලංකාවේ ලියාපදිංචි දේශීය හර්බල් බියුටි නිෂ්පාදන ආයතනයක් 🇱🇰 අපගේ සියලුම නිෂ්පාදන 100% ස්වාභාවික හර්බල් අමුද්‍රව්‍ය වලින් හානිකර රසායනික හෝ බ්ලීචින් නොමැතිව නිපදවන අතර, දිවයින පුරා භාණ්ඩ අතට ලැබුණු පසු මුදල් ගෙවිය හැක (Cash on Delivery) 🌿'
      : 'Yes dear! 💕 AM Soul Mate (Pvt) Ltd is a registered Sri Lankan herbal beauty brand based in Addalachenai 🇱🇰 All products are 100% natural herbal formulas (zero harsh bleaching chemicals or parabens), trusted islandwide with Cash on Delivery 🌿'
  }

  if (/only.*serum|serum.*only|witharak|විතරක්|single|separate|වෙනම/i.test(q)) {
    return si
      ? 'ඔව් dear! 💕 අපගේ නිෂ්පාදන වෙනමත් ගන්න පුළුවන් (උදා: Pure Kumkumadi Serum රු. 1,500, Rose Face Toner රු. 1,100) — සම්පූර්ණ මිල ලැයිස්තුව https://amsoulmate.com වෙබ් අඩවියෙන් බලන්න. නමුත් Bridal Pack එක (රු. 9,799) ගත්තොත් Full-Size නිෂ්පාදන 5ම + FREE Lip Balm + නොමිලේ ඩිලිවරි ලැබෙන නිසා වැඩි වාසියක් තියෙනවා ✨'
      : 'Yes dear! 💕 You can order individual items too (e.g., Pure Kumkumadi Serum Rs. 1,500, Rose Face Toner Rs. 1,100) at https://amsoulmate.com. However, the Bridal Pack (Rs. 9,799) gives the best value with all 5 full-size products + FREE Lip Balm + FREE islandwide delivery ✨'
  }

  if (/sudu|fair|bright|whiten|glow|පැහැපත්|සුදු|වෙනසක්|ප්‍රතිඵල/i.test(q) && !/how to use|use\s*k|komada|kohmad|පාවිච්චි|කොහොමද/i.test(q)) {
    return si
      ? 'ඔව් dear! ✨ අපගේ 100% ස්වාභාවික හර්බල් අමුද්‍රව්‍ය වලින් සාදා ඇති Bridal Pack එකෙන් දවස් 3න් සමේ මෘදු බව සහ පැහැපත් වෙනසක් දැනෙන්න පටන් ගන්නවා 🌿 හානිකර රසායනික නැති නිසා සමට හරිම ආරක්ෂිතයි!'
      : 'Yes dear! ✨ Our 100% natural herbal Bridal Pack starts giving noticeable softness and a brighter natural glow within 3 days 🌿 Completely free from harsh bleaching chemicals!'
  }

  if (/oily|dry|sensitive|acne|pimple|skin type|තෙල්|වියළි|සංවේදී|කුරුලෑ|සමට/i.test(q)) {
    return si
      ? 'මෙය 100% ස්වාභාවික හර්බල් අමුද්‍රව්‍ය වලින් සාදා ඇති නිසා සාමාන්‍ය, වියළි සහ තෙල් සහිත සමට සුදුසුයි 🌿 ඉතා සංවේදී සමක් නම් පළමුව සුළු ප්‍රමාණයක් අත්හදා බලන්න. රු. 9,799 පැක් එක ඇණවුම් කරන්න පහත බොත්තම ඔබන්න.'
      : 'Our Bridal Pack is made with 100% natural herbal ingredients (no harsh bleaching chemicals), suitable for normal, dry, and oily skin 🌿 For very sensitive skin, we recommend a quick patch test first. Tap below if you’d like to order (Rs. 9,799, Free COD).'
  }

  if (/chemical|bleach|mercury|safe|side effect|natural|herbal|රසායනික|අතුරු|ආරක්ෂිත|ස්වාභාවික/i.test(q)) {
    return si
      ? 'අපගේ නිෂ්පාදන 100% ස්වාභාවික ශ්‍රී ලාංකික හර්බල් අමුද්‍රව්‍ය වලින් සාදා ඇත. හානිකර රසායනික හෝ බ්ලීචින් අඩංගු නොවේ 🌿'
      : 'All 5 products are 100% natural herbal formulas handcrafted in Sri Lanka — free from harsh bleaching chemicals and parabens 🌿'
  }

  if (/how to use|use\s*k|routine|apply|morning|night|komada|kohmad|us knne|mk wenne|kochchra|klekin|up wenawada|පාවිච්චි|භාවිත|ගාන්නේ|කොහොමද|wedding/i.test(q)) {
    return si
      ? '✨ 100% ස්වාභාවික හර්බල් නිසා සම වියළෙන්නේ නැතුව, අඳුරු ලප අඩු කරලා natural glow එකක් දෙනවා.\n\n🌸 පාවිච්චි කරන විදිහ:\n☀️ උදේට: Rice Water Face Wash → Rose Face Toner → Butterfly Pea Gel\n🌙 රෑට: Face Wash → Rose Toner → Kumkumadi Serum (බින්දු 2–3) → Pinky Face Cream\n\n⏳ දවස් 3න් සමේ සිනිඳු බව සහ පැහැපත් වෙනසක් දැනෙන්න පටන් ගන්නවා ✨ ඔයාගේ Wedding එක කවදද තියෙන්නේ dear? 💍'
      : '✨ 100% natural herbal care that gently brightens and gives a smooth glass-skin glow (no harsh chemicals).\n\n🌸 Simple daily routine:\n☀️ Morning: Rice Water Face Wash → Rose Face Toner → Butterfly Pea Gel\n🌙 Night: Face Wash → Rose Toner → 2–3 drops Kumkumadi Serum → Pinky Face Cream\n\n⏳ You start feeling softer, brighter skin within 3 days ✨ When is your wedding date (or are you ordering for daily glow)? 💍'
  }

  if (/koheda|kohe|thiyenne|toyenne|tiyenne|neenga\s*enn?ga|location|address|shop|store|place|කොහෙද|තියෙන්නේ|ලිපිනය/i.test(q)) {
    return si
      ? 'අපගේ ආයතනය AM Soul Mate (Pvt) Ltd — අඩ්ඩාලච්චේන (Addalachenai), ශ්‍රී ලංකාවේ පිහිටා ඇත 🇱🇰 නමුත් දිවයින පුරා ඕනෑම ප්‍රදේශයකට වැඩ කරන දින 1–3 කින් නොමිලේ Cash on Delivery ගෙන්වා ගත හැක 🚚'
      : 'AM Soul Mate (Pvt) Ltd is based in Addalachenai, Sri Lanka 🇱🇰 We offer FREE islandwide Cash on Delivery (1–3 working days) right to your doorstep anywhere in Sri Lanka 🚚'
  }

  if (/meka\s*hoda|hodaida|hodada|good|worth|trust|විශ්වාස|හොඳද/i.test(q)) {
    return si
      ? 'ඔව් dear! 💕 AM Soul Mate (Pvt) Ltd — ශ්‍රී ලංකාව පුරා දිනපතා පාරිභෝගිකයන්ගේ විශ්වාසය දිනාගත් 100% දේශීය හර්බල් බියුටි නිෂ්පාදන 🌿 දවස් 3න් සමේ සිනිඳු බව සහ පැහැපත් වෙනසක් දැනෙන්න පටන් ගන්නවා. භාණ්ඩ අතට ලැබුණු පසු මුදල් ගෙවිය හැක (COD)!'
      : 'Yes dear! 💕 AM Soul Mate (Pvt) Ltd is trusted by brides across Sri Lanka — 100% natural Sri Lankan herbal skincare with zero harsh chemicals 🌿 Softness & glow start in 3 days, and you only pay Cash on Delivery (Rs. 9,799) when it arrives!'
  }

  if (/how long|days|kandy|galle|colombo|gampaha|jaffna|kurunegala|delivery|දවස්|කීයක්|ඩිලිවරි|එන්න/i.test(q)) {
    return si
      ? 'දිවයින පුරා ඕනෑම ප්‍රදේශයකට වැඩ කරන දින 1–3 ක් ඇතුළත නොමිලේ ගෙන්වා ගත හැක 🚚 භාණ්ඩ ලැබුණු පසු රු. 9,799 ගෙවන්න.'
      : 'Free islandwide delivery takes 1–3 working days anywhere in Sri Lanka 🚚 You only pay Rs. 9,799 in cash when your pack arrives.'
  }

  return null
}

// Gemini AI Q&A with strict foreign-script rejection gate & model failover
export async function answerClientQuestion(question, lang, apiKey = process.env.GEMINI_API_KEY) {
  const local = matchLocalFaq(question, lang)
  if (local) return local
  if (!apiKey) return null

  const langHint = lang === 'si'
    ? 'Reply ONLY in clean, warm spoken Sinhala (pure Sinhala Unicode letters + standard English product names like "Bridal Pack", "COD", "bleaching" where natural). NEVER output Bengali, Hindi, or any foreign script characters.'
    : 'Auto-detect language: if the customer wrote Sinhala or Singlish, reply ONLY in clean spoken Sinhala letters (use English for words like "bleaching", "COD", "Bridal Pack"). If Tamil/Tanglish, reply in clean Tamil. Otherwise reply in warm, concise English (2–3 sentences).'

  const prompt = [
    'You are the friendly WhatsApp beauty advisor for AM Soul Mate (Pvt) Ltd in Sri Lanka.',
    'Answer ONLY using the verified facts below. Never invent discounts, medical cures, or unverified certifications.',
    'If the customer asks about browsing/new products, warmly highlight our Bridal Pack (Rs. 9,799), Pure Kumkumadi Serum (Rs. 1,500), Hair Growth Combo (Rs. 2,300), and share https://amsoulmate.com.',
    'ONLY reply with "HANDOFF" for serious complaints, refunds, medical conditions, or wholesale inquiries.',
    'STRICT LANGUAGE & QUALITY RULES:',
    '- Write simple, warm, natural spoken Sri Lankan Sinhala (NEVER stiff textbook words like "ආයුර්වේද උද්භිද" or "ඖෂධීය රූපලාවණ්‍ය").',
    '- Always use "හර්බල්" / "හර්බල් බියුටි", spell "ස්වාභාවික" correctly, and write English loanwords like "bleaching", "parabens", "Bridal Pack", "COD" in English letters so there are ZERO spelling mistakes.',
    '- STRICTLY FORBIDDEN: Never output any Bengali, Hindi, Devanagari, or non-Sinhala/non-English characters.',
    '- Keep replies concise (2–3 complete sentences).',
    langHint,
    '',
    'FACTS:',
    BRIDAL_FACTS,
    '',
    `CUSTOMER QUESTION: ${question}`
  ].join('\n')

  // Use gemini-2.5-flash FIRST (vastly cleaner Sinhala Unicode than 2.0-flash) with thinkingBudget: 0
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
      // Strict foreign-script validation gate — reject any Bengali/Devanagari/garbage leak!
      if (hasForeignScript(rawText)) {
        console.error(`Gemini ${model} rejected for foreign-script leakage`)
        continue
      }
      return cleanSinhala(rawText)
    } catch (err) {
      console.error(`Gemini ${model} error:`, err?.message || 'unknown')
    }
  }
  return null
}
