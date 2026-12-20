// AM Soul Mate — Sri Lankan Multilingual Language & Script Profiler
// Supports: English (en), Sinhala script (si), Singlish (singlish), Tamil script (ta), Tamilish (tamilish)

// Strict script gate: blocks Bengali (\u0980-\u09FF), Devanagari (\u0900-\u097F),
// other non-SL Indic scripts, Cyrillic, Arabic, CJK, and replacement chars (\uFFFD).
export function hasForeignScript(text) {
  if (!text) return true
  return /[\u0900-\u0B7F\u0C00-\u0D7F\u0E00-\u0EFF\u0400-\u06FF\u3000-\u9FFF\uAC00-\uD7AF\uFFFD]/u.test(text)
}

// Local Sri Lankan Sinhala tone & spelling sanitizer
export function cleanSinhala(text) {
  return String(text || '')
    .replace(/ස්වභාවික/g, 'ස්වාභාවික')
    .replace(/උද්භද/g, 'උද්භිද')
    .replace(/ආයුර්වේද\s*(උද්භිද|බොටනිකල්)\s*සාරයෙන්\s*(සමන්විත|යුක්තයි)/g, 'හර්බල් අමුද්‍රව්‍ය වලින් සාදා ඇත')
    .replace(/ඖෂධීය\s*රූපලාවණ්‍ය/g, 'හර්බල් බියුටි')
    .replace(/\s+\n/g, '\n')
    .trim()
}

const SINGLISH_RE = /\b(mek|meka|kyda|kiyd|kiyada|keeyada|mila|gana|ganan|kohomd|kohomada|kohmad|kohmd|koheda|kohda|pawichchi|pawichy|pawichi|krnne|krn|karanne|karanna|oyala|oya|mata|mage|ekak|dekak|thunak|ona|oni|one|ganna|puluwanda|puluvanda|thiyenwd|thiyenawa|thiyeda|thiyenne|tiyenne|tiynee|hondada|hodaida|hodada|hoda|aththatama|wadi|adu|dawas|kiyak|keeyak|yanawada|epa|epaa|passe|balamu|sudu|lapa|kurula|muna|sama|wistara|wisthara|ewanna|denna|akka|nangi|ayubowan|eka|ekakuth|da)\b/i

const TAMILISH_RE = /\b(ithu|idhu|evvalavu|evalavu|ewlwu|evalo|evlo|ivelavu|ivlo|vilai|ethana|ninga|neenga|enga|ennga|irukinga|irukka|iruka|irukku|epdi|eppadi|panrathu|pananum|podanum|podu|enaku|enakku|onnu|rendu|moonu|venum|vendam|venam|sollunga|anuppunga|konjam|korakka|mudiyuma|romba|nalla|irukuma|naal|aagum|apram|pakalam|vanakkam|aama|enna|kidaikkuma|akka|thangachi)\b/i

// Strip common English product names before judging whether a message switched to English
function stripProductTokens(text) {
  return String(text || '')
    .replace(/\b(am\s*soul\s*mate|bridal\s*(combo|pack)|pinky(\s*whitening)?(\s*face)?\s*cream|lip\s*balm|kumkumadi|serum|toner|gel|face\s*wash|cod|free|delivery|price|order|rs\.?|lkr|4,?800|9,?799|40g|30g)\b/gi, ' ')
    .trim()
}

/**
 * Detect language, script, confidence, and Sri Lankan communication style.
 * Respects explicit preferred_language override and avoids accidental language switching.
 */
export function detectLanguageProfile(text, prevProfile = {}, explicitChoice = null) {
  const raw = String(text || '').trim()

  // 1. Explicit language button override always wins
  if (explicitChoice && ['en', 'si', 'ta'].includes(explicitChoice)) {
    const script = explicitChoice === 'si' ? 'sinhala' : explicitChoice === 'ta' ? 'tamil' : 'latin'
    return {
      detected_language: explicitChoice,
      preferred_language: explicitChoice,
      preferred_script: script,
      language_confidence: 1.0,
      communication_style: explicitChoice === 'en' ? 'standard' : 'local_script',
      response_mode: explicitChoice // 'en' | 'si' | 'ta' | 'singlish' | 'tamilish'
    }
  }

  const prevLang = prevProfile?.preferred_language || prevProfile?.detected_language || prevProfile?.lang || null
  const prevScript = prevProfile?.preferred_script || null

  // 2. Native Unicode scripts (highest confidence)
  if (/[\u0d80-\u0dff]/u.test(raw)) {
    return {
      detected_language: 'si',
      preferred_language: prevProfile?.preferred_language || null,
      preferred_script: 'sinhala',
      language_confidence: 0.98,
      communication_style: 'local_sinhala',
      response_mode: prevProfile?.preferred_language === 'ta' ? 'ta' : prevProfile?.preferred_language === 'en' ? 'en' : 'si'
    }
  }
  if (/[\u0b80-\u0bff]/u.test(raw)) {
    return {
      detected_language: 'ta',
      preferred_language: prevProfile?.preferred_language || null,
      preferred_script: 'tamil',
      language_confidence: 0.98,
      communication_style: 'local_tamil',
      response_mode: prevProfile?.preferred_language === 'si' ? 'si' : prevProfile?.preferred_language === 'en' ? 'en' : 'ta'
    }
  }

  // 3. Sri Lankan Singlish / Tamilish in Latin script
  const hasSinglish = SINGLISH_RE.test(raw)
  const hasTamilish = TAMILISH_RE.test(raw)

  if (hasSinglish && !hasTamilish) {
    return {
      detected_language: 'si',
      preferred_language: prevProfile?.preferred_language || null,
      preferred_script: 'singlish',
      language_confidence: 0.92,
      communication_style: 'singlish',
      response_mode: prevProfile?.preferred_language === 'en'
        ? 'en'
        : prevProfile?.preferred_language === 'ta'
          ? 'ta'
          : (prevScript === 'sinhala' ? 'si' : 'singlish')
    }
  }
  if (hasTamilish && !hasSinglish) {
    return {
      detected_language: 'ta',
      preferred_language: prevProfile?.preferred_language || null,
      preferred_script: 'tamilish',
      language_confidence: 0.92,
      communication_style: 'tamilish',
      response_mode: prevProfile?.preferred_language === 'en'
        ? 'en'
        : prevProfile?.preferred_language === 'si'
          ? 'si'
          : (prevScript === 'tamil' ? 'ta' : 'tamilish')
    }
  }

  // 4. Short / numeric / emoji-only / product-name-only messages: preserve existing profile!
  const remainder = stripProductTokens(raw).replace(/[^a-z]/gi, '')
  if (!remainder || remainder.length < 2) {
    const lang = prevLang || 'en'
    const script = prevScript || (lang === 'si' ? 'sinhala' : lang === 'ta' ? 'tamil' : 'latin')
    const mode = script === 'singlish' ? 'singlish' : script === 'tamilish' ? 'tamilish' : lang
    return {
      detected_language: lang,
      preferred_language: prevProfile?.preferred_language || null,
      preferred_script: script,
      language_confidence: prevLang ? 0.85 : 0.4,
      communication_style: prevProfile?.communication_style || 'standard',
      response_mode: mode
    }
  }

  // 5. Clear English sentence
  const isEnglish = /[a-z]{2,}/i.test(remainder)
  if (isEnglish) {
    // If customer explicitly chose Sinhala/Tamil earlier, honor their explicit preference
    if (prevProfile?.preferred_language && prevProfile.preferred_language !== 'en') {
      const pLang = prevProfile.preferred_language
      return {
        detected_language: 'en',
        preferred_language: pLang,
        preferred_script: prevScript || (pLang === 'si' ? 'sinhala' : 'tamil'),
        language_confidence: 0.85,
        communication_style: prevProfile.communication_style || 'standard',
        response_mode: pLang
      }
    }
    // Check if English has clear English words (not just a name/address or unknown gibberish)
    const englishWords = /\b(hi|hello|hey|how|much|price|prise|cost|delivery|delivry|free|order|want|buy|use|apply|where|shop|location|original|good|safe|days|details|info|send|pls|please|thanks|thank|yes|no|ok|okay|confirm|cancel|edit|pcs|pack|cream|bridal|pinky|what|when|can|is|it|my|the|for|skin|oily|dry|sensitive|discount|discnt|track|parcel|human|agent|help)\b/i.test(raw)
    return {
      detected_language: 'en',
      preferred_language: prevProfile?.preferred_language || null,
      preferred_script: 'latin',
      language_confidence: englishWords ? 0.9 : 0.45,
      communication_style: 'standard',
      response_mode: 'en'
    }
  }

  // 6. Uncertain fallback
  const fallbackLang = prevLang || 'en'
  return {
    detected_language: fallbackLang,
    preferred_language: prevProfile?.preferred_language || null,
    preferred_script: prevScript || 'latin',
    language_confidence: 0.35,
    communication_style: 'standard',
    response_mode: fallbackLang
  }
}

// Helper to pick response text matching customer's Sri Lankan style (en / si / singlish / ta / tamilish)
export function pickStyle(mode, { en, si, singlish, ta, tamilish }) {
  if (mode === 'singlish') return singlish || si || en
  if (mode === 'si') return cleanSinhala(si || en)
  if (mode === 'tamilish') return tamilish || ta || en
  if (mode === 'ta') return ta || en
  return en
}
