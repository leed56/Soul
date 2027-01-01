// AM Soul Mate — Advanced Sri Lankan Multilingual Language & Script Profiler
// Supports: English, Sinhala script, Singlish (Romanized Sinhala), Tamil script, Tamilish/Tanglish,
// broken English, mixed-language sentences, abbreviations, and unseen phonetic spellings.
// CRITICAL RULE: Neutral greetings ("Hi", "Hello", "OK", "Yes") & English product names NEVER lock English.

export function hasForeignScript(text) {
  if (!text) return true
  return /[\u0900-\u0B7F\u0C00-\u0D7F\u0E00-\u0EFF\u0400-\u06FF\u3000-\u9FFF\uAC00-\uD7AF\uFFFD]/u.test(text)
}

export function cleanSinhala(text) {
  return String(text || '')
    .replace(/ස්වභාවික/g, 'ස්වාභාවික')
    .replace(/උද්භද/g, 'උද්භිද')
    .replace(/ආයුර්වේද\s*(උද්භිද|බොටනිකල්)\s*සාරයෙන්\s*(සමන්විත|යුක්තයි)/g, 'හර්බල් අමුද්‍රව්‍ය වලින් සාදා ඇත')
    .replace(/ඖෂධීය\s*රූපලාවණ්‍ය/g, 'හර්බල් බියුටි')
    .replace(/\s+\n/g, '\n')
    .trim()
}

// Comprehensive Sri Lankan Singlish lexical & morphological detector
const SINGLISH_RE = /\b(mek|meka|meke|kyda|kiyd|kiydha|kiyada|keeyada|mila|gana|ganan|kohomd|kohomada|kohmad|kohmd|koheda|kohda|kohe|pawichchi|pawichy|pawichi|pavichi|krnne|krn|karanne|karanna|oyala|oya|mata|mage|ekak|dekak|thunak|hatharak|pahak|ona|oni|ganna|ganne|puluwanda|puluvanda|thiyenwd|thiyenawada|thiyenawa|thiyeda|thiyenne|tiyenne|tiynee|hondada|hodaida|hodada|hoda|hondama|aththatama|wadi|godak|adu|dawas|dawasata|kiyak|keeyak|yanawada|epa|epaa|passe|balamu|sudu|lapa|kurula|muna|sama|wistara|wisthara|ewanna|ewuwada|denna|akka|nangi|ayubowan|eka|ekakuth|monada|monawada|aluth|aluthin|awilla|wena|anith|thawa|pennanna|mokakda|keparakda|ude|rathri|inne|walada|walata|gedarata|genawada|nadda|danma|awada|salli|kandayama|kenek|da|suba|subha|nawa|wasarak|wewa|awurudu|aurudu|awuruddak|bohoma|sthuthi|stuthi|istuthi|pathum)\b/i

// Comprehensive Sri Lankan Tamilish / Tanglish lexical & morphological detector
const TAMILISH_RE = /\b(ithu|idhu|ithula|evvalavu|evalavu|ewlwu|evalo|evlo|ivelavu|ivlo|vilai|ethana|ninga|neenga|enga|ennga|irukinga|irukingala|irukka|iruka|iruku|irukku|irukuma|epdi|eppadi|panrathu|pananum|panalama|pannathinga|podanum|podalama|podu|payanpaduthurathu|enaku|enakku|onnu|rendu|moonu|naalu|venum|vendam|venam|sollunga|anuppunga|anuppuvingala|anupiyacha|konjam|korakka|mudiyuma|romba|athigam|nalla|naal|aagum|apram|pakalam|vanakkam|vanakam|aama|enna|kidaikkuma|pudhu|puthu|vera|ellam|kadai|veetuku|vaanganum|vanthucha|eppo|varum|thangachi|puthandu|puththandu|vazhthukkal|valthukkal|nandri|free\s+ah|original\s+ah)\b/i

// Neutral greetings & brand/product tokens that MUST NOT lock a customer's language to English
const NEUTRAL_GREETING_RE = /^((hi+|he+llo+|he+y+|good\s*(morning|afternoon|evening|night))(\s+(dr|dear|sis|sister|bro|miss|madam|sir|friend))?|ok|okay|yes|no|thanks?|thank\s*you|pls|please|[\p{Emoji}\s.,!?]+)[?!.\s\p{Emoji}]*$/iu

function stripProductTokens(text) {
  return String(text || '')
    .replace(/\b(am\s*soul\s*mate|bridal\s*(combo|pack)|pinky(\s*whitening)?(\s*face)?\s*cream|lip\s*balm|kumkumadi|serum|toner|gel|face\s*wash|soap|scrub|hair\s*(oil|shampoo|combo)|foot\s*cream|cod|free|delivery|price|order|products?|new|rs\.?|lkr|4,?800|9,?799|40g|30g|colombo|kandy|jaffna|negombo|galle)\b/gi, ' ')
    .trim()
}

export function detectLanguageProfile(text, prevProfile = {}, explicitChoice = null) {
  const raw = String(text || '').trim()

  // 1. Explicit language selection button always wins
  if (explicitChoice && ['en', 'si', 'ta'].includes(explicitChoice)) {
    const script = explicitChoice === 'si' ? 'sinhala' : explicitChoice === 'ta' ? 'tamil' : 'latin'
    return {
      detected_language: explicitChoice,
      preferred_language: explicitChoice,
      explicit_language_preference: explicitChoice,
      preferred_script: script,
      language_confidence: 1.0,
      communication_style: explicitChoice === 'en' ? 'standard' : 'local_script',
      response_mode: explicitChoice
    }
  }

  const prevExplicit = prevProfile?.explicit_language_preference || prevProfile?.preferred_language || null
  const prevLang = prevExplicit || prevProfile?.detected_language || prevProfile?.lang || null
  const prevScript = prevProfile?.preferred_script || null

  // 2. Native Unicode scripts (highest confidence — overrides non-explicit previous language!)
  if (/[\u0d80-\u0dff]/u.test(raw)) {
    return {
      detected_language: 'si',
      preferred_language: prevExplicit || 'si',
      explicit_language_preference: prevExplicit,
      preferred_script: 'sinhala',
      language_confidence: 0.99,
      communication_style: 'local_sinhala',
      response_mode: prevExplicit === 'ta' ? 'ta' : prevExplicit === 'en' ? 'en' : 'si'
    }
  }
  if (/[\u0b80-\u0bff]/u.test(raw)) {
    return {
      detected_language: 'ta',
      preferred_language: prevExplicit || 'ta',
      explicit_language_preference: prevExplicit,
      preferred_script: 'tamil',
      language_confidence: 0.99,
      communication_style: 'local_tamil',
      response_mode: prevExplicit === 'si' ? 'si' : prevExplicit === 'en' ? 'en' : 'ta'
    }
  }

  // 3. Sri Lankan Singlish & Tamilish detection (checked BEFORE English!)
  const hasSinglish = SINGLISH_RE.test(raw)
  const hasTamilish = TAMILISH_RE.test(raw)

  // Handle disambiguation if a shared word like "akka" appears with stronger Tamil/Sinhala cues
  if (hasSinglish && !hasTamilish) {
    return {
      detected_language: 'si',
      preferred_language: prevExplicit || 'si',
      explicit_language_preference: prevExplicit,
      preferred_script: 'singlish',
      language_confidence: 0.94,
      communication_style: 'singlish',
      response_mode: prevExplicit === 'en'
        ? 'en'
        : prevExplicit === 'ta'
          ? 'ta'
          : (prevScript === 'sinhala' ? 'si' : 'singlish')
    }
  }
  if (hasTamilish && !hasSinglish) {
    return {
      detected_language: 'ta',
      preferred_language: prevExplicit || 'ta',
      explicit_language_preference: prevExplicit,
      preferred_script: 'tamilish',
      language_confidence: 0.94,
      communication_style: 'tamilish',
      response_mode: prevExplicit === 'en'
        ? 'en'
        : prevExplicit === 'si'
          ? 'si'
          : (prevScript === 'tamil' ? 'ta' : 'tamilish')
    }
  }
  if (hasSinglish && hasTamilish) {
    // Score matches to break ties (e.g., "how much akka" vs "evlo akka")
    const siScore = (raw.match(new RegExp(SINGLISH_RE.source, 'gi')) || []).length
    const taScore = (raw.match(new RegExp(TAMILISH_RE.source, 'gi')) || []).length
    const winner = taScore > siScore ? 'ta' : 'si'
    return {
      detected_language: winner,
      preferred_language: prevExplicit || winner,
      explicit_language_preference: prevExplicit,
      preferred_script: winner === 'ta' ? 'tamilish' : 'singlish',
      language_confidence: 0.85,
      communication_style: winner === 'ta' ? 'tamilish' : 'singlish',
      response_mode: winner === 'ta' ? 'tamilish' : 'singlish'
    }
  }

  // 4. Neutral greeting ("Hi", "Hello", "OK", "Yes") -> DO NOT lock English! Preserve prior language if known.
  if (NEUTRAL_GREETING_RE.test(raw)) {
    const lang = prevLang || 'en'
    const script = prevScript || (lang === 'si' ? 'sinhala' : lang === 'ta' ? 'tamil' : 'latin')
    const mode = script === 'singlish' ? 'singlish' : script === 'tamilish' ? 'tamilish' : lang
    return {
      detected_language: lang,
      preferred_language: prevExplicit || null,
      explicit_language_preference: prevExplicit,
      preferred_script: script,
      language_confidence: prevLang ? 0.8 : 0.4,
      communication_style: prevProfile?.communication_style || 'standard',
      response_mode: mode
    }
  }

  // 5. Product-name-only / numeric / short messages -> preserve previous language profile!
  const remainder = stripProductTokens(raw).replace(/[^a-z]/gi, '')
  if (!remainder || remainder.length < 2) {
    const lang = prevLang || 'en'
    const script = prevScript || (lang === 'si' ? 'sinhala' : lang === 'ta' ? 'tamil' : 'latin')
    const mode = script === 'singlish' ? 'singlish' : script === 'tamilish' ? 'tamilish' : lang
    return {
      detected_language: lang,
      preferred_language: prevExplicit || null,
      explicit_language_preference: prevExplicit,
      preferred_script: script,
      language_confidence: prevLang ? 0.85 : 0.45,
      communication_style: prevProfile?.communication_style || 'standard',
      response_mode: mode
    }
  }

  // 6. Clear English or Broken English sentence
  const englishCue = /\b(how|hw|mch|much|hm|price|prise|cost|delivery|delivry|chg|free|order|want|wnt|buy|use|apply|dis|where|shop|location|original|good|safe|days|details|info|send|pls|please|confirm|cancel|edit|pcs|pack|cream|bridal|pinky|what|which|when|can|is|it|my|the|for|skin|oily|dry|sensitive|discount|discnt|track|parcel|human|agent|help|other|all|new|latest|popular|best|compare|ingredients|review|photo|pic|video|stock|available)\b/i.test(raw)

  if (englishCue) {
    if (prevExplicit && prevExplicit !== 'en') {
      return {
        detected_language: 'en',
        preferred_language: prevExplicit,
        explicit_language_preference: prevExplicit,
        preferred_script: prevScript || (prevExplicit === 'si' ? 'sinhala' : 'tamil'),
        language_confidence: 0.85,
        communication_style: prevProfile?.communication_style || 'standard',
        response_mode: prevExplicit
      }
    }
    return {
      detected_language: 'en',
      preferred_language: prevExplicit || null,
      explicit_language_preference: prevExplicit,
      preferred_script: 'latin',
      language_confidence: 0.9,
      communication_style: 'standard',
      response_mode: 'en'
    }
  }

  // 7. Unknown Latin text (might be unseen Singlish/Tamilish/address) -> low confidence so Gemini semantic NLU can classify it!
  const fallbackLang = prevLang || 'en'
  const fallbackScript = prevScript || 'latin'
  return {
    detected_language: fallbackLang,
    preferred_language: prevExplicit || null,
    explicit_language_preference: prevExplicit,
    preferred_script: fallbackScript,
    language_confidence: 0.35,
    communication_style: prevProfile?.communication_style || 'standard',
    response_mode: fallbackScript === 'singlish' ? 'singlish' : fallbackScript === 'tamilish' ? 'tamilish' : fallbackLang
  }
}

export function pickStyle(mode, { en, si, singlish, ta, tamilish }) {
  if (mode === 'singlish') return singlish || si || en
  if (mode === 'si') return cleanSinhala(si || en)
  if (mode === 'tamilish') return tamilish || ta || en
  if (mode === 'ta') return ta || en
  return en
}
