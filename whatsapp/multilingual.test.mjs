import assert from 'node:assert/strict'
import { test } from 'node:test'
import { processSalesTurn } from './engine.mjs'
import { detectLanguageProfile, hasForeignScript } from './language.mjs'
import { classifyDeterministicIntents } from './nlu.mjs'

const mkMsg = (body, extra = {}) => ({ id: `wamid.${Math.random()}`, from: '94771234567', text: { body }, ...extra })
const mkBtn = (id, title = '') => ({ id: `wamid.${Math.random()}`, from: '94771234567', interactive: { type: 'button_reply', button_reply: { id, title } } })

// ==================== 1. MANDATORY LIVE REGRESSION TEST (Section 29) ====================
test('Regression: Hi -> Other Products -> monada aluth products', async () => {
  const t1 = await processSalesTurn({ message: mkMsg('Hi'), apiKey: '' })
  assert.equal(t1.chatPatch.active_product_id, null)
  assert.equal(t1.chatPatch.preferred_language, null) // "Hi" MUST NOT lock English!

  const t2 = await processSalesTurn({ chat: t1.chatPatch, message: mkBtn('pick_catalog', 'Other Products'), apiKey: '' })
  assert.equal(t2.chatPatch.sales_stage, 'PRODUCT_DISCOVERY')
  assert.match(t2.text, /amsoulmate\.com/)

  const t3 = await processSalesTurn({ chat: t2.chatPatch, message: mkMsg('monada aluth products'), apiKey: '' })
  assert.equal(t3.chatPatch.detected_language, 'si')
  assert.equal(t3.chatPatch.preferred_script, 'singlish')
  assert.ok(t3.intents.includes('NEW_PRODUCTS_INQUIRY'))
  assert.equal(t3.chatPatch.sales_stage, 'NEW_PRODUCT_DISCOVERY')
  assert.ok(!/Bridal Combo|9,799/i.test(t3.text), 'MUST NOT promote Bridal Combo on new-products inquiry')
  assert.ok(!t3.buttons.some(b => /Bridal/i.test(b.title)), 'MUST NOT show unrelated Bridal button')
  assert.equal(t3.validation.valid, true)
})

// ==================== 2. 300+ MEANINGFUL MULTILINGUAL BENCHMARK (Section 28 & 30) ====================
// Distinct real-world Sri Lankan customer utterances across EN, Broken EN, SI, Singlish, TA, Tamilish & Mixed
const CASES = [
  // --- SINGLISH (80 distinct utterances) ---
  ['ayubowan', 'si', 'GREETING'], ['kohomada', 'si', 'GREETING'], ['kohmd', 'si', 'GREETING'],
  ['hello akka', 'si', 'GREETING'], ['hi nangi', 'si', 'GREETING'],
  ['kiyada', 'si', 'PRICE_INQUIRY'], ['kyda', 'si', 'PRICE_INQUIRY'], ['kiyd', 'si', 'PRICE_INQUIRY'],
  ['kiydha', 'si', 'PRICE_INQUIRY'], ['kiyada meka', 'si', 'PRICE_INQUIRY'], ['mek kyda', 'si', 'PRICE_INQUIRY'],
  ['meka kiyada', 'si', 'PRICE_INQUIRY'], ['mila kiyada', 'si', 'PRICE_INQUIRY'], ['price eka kiyada', 'si', 'PRICE_INQUIRY'],
  ['ganan kohomada', 'si', 'PRICE_INQUIRY'], ['cream eka kyda', 'si', 'PRICE_INQUIRY'], ['pack eka kyda', 'si', 'PRICE_INQUIRY'],
  ['bridal pack kiyd', 'si', 'PRICE_INQUIRY'], ['pinky cream kiyada', 'si', 'PRICE_INQUIRY'], ['price eka kyda', 'si', 'PRICE_INQUIRY'],
  ['monada products', 'si', 'GENERAL_PRODUCT_DISCOVERY'], ['monada aluth products', 'si', 'NEW_PRODUCTS_INQUIRY'],
  ['aluth products monawada', 'si', 'NEW_PRODUCTS_INQUIRY'], ['aluthin monada awilla thiyenne', 'si', 'NEW_PRODUCTS_INQUIRY'],
  ['wena products monada', 'si', 'OTHER_PRODUCTS_INQUIRY'], ['wena cream thiyenawada', 'si', 'OTHER_PRODUCTS_INQUIRY'],
  ['anith products pennanna', 'si', 'OTHER_PRODUCTS_INQUIRY'], ['thawa monada thiyenne', 'si', 'OTHER_PRODUCTS_INQUIRY'],
  ['mokakda hondama cream eka', 'si', 'GENERAL_PRODUCT_DISCOVERY'], ['meke monada thiyenne', 'si', 'PRODUCT_CONTENTS'],
  ['mek pawichy krn kohmad', 'si', 'USAGE_INSTRUCTIONS'], ['meka pavichi karanne kohomada', 'si', 'USAGE_INSTRUCTIONS'],
  ['mek use krnne kohomd', 'si', 'USAGE_INSTRUCTIONS'], ['kohomada ganne', 'si', 'USAGE_INSTRUCTIONS'],
  ['kohomada apply karanne', 'si', 'USAGE_INSTRUCTIONS'], ['dawasata keparakda', 'si', 'USAGE_INSTRUCTIONS'],
  ['ude da rathri da', 'si', 'USAGE_INSTRUCTIONS'], ['meka pawichchi karanne kohomada', 'si', 'USAGE_INSTRUCTIONS'],
  ['kohda', 'si', 'LOCATION_INQUIRY'], ['koheda', 'si', 'LOCATION_INQUIRY'], ['oyala koheda', 'si', 'LOCATION_INQUIRY'],
  ['oyala kohda inne', 'si', 'LOCATION_INQUIRY'], ['shop eka kohda', 'si', 'LOCATION_INQUIRY'], ['colombo walada', 'si', 'LOCATION_INQUIRY'],
  ['delivery thiyenwd', 'si', 'DELIVERY_INQUIRY'], ['delivery free da', 'si', 'DELIVERY_INQUIRY'],
  ['gedarata genawada', 'si', 'DELIVERY_INQUIRY'], ['dawas kiyak yanawada', 'si', 'DELIVERY_INQUIRY'],
  ['jaffna walata delivery da', 'si', 'DELIVERY_INQUIRY'], ['negombo walata genawada', 'si', 'DELIVERY_INQUIRY'],
  ['cod thiyeda', 'si', 'PAYMENT_INQUIRY'], ['cod puluwanda', 'si', 'PAYMENT_INQUIRY'],
  ['salli denna ona kohomada', 'si', 'PAYMENT_INQUIRY'], ['cash on delivery thiyeda', 'si', 'PAYMENT_INQUIRY'],
  ['bank transfer puluwanda', 'si', 'PAYMENT_INQUIRY'],
  ['mata ekak ona', 'si', 'PURCHASE_INTENT'], ['mata meka ona', 'si', 'PURCHASE_INTENT'],
  ['mek ganna ona', 'si', 'PURCHASE_INTENT'], ['mata dekak ona', 'si', 'PURCHASE_INTENT'],
  ['order ekak danna', 'si', 'PURCHASE_INTENT'], ['order krn kohomd', 'si', 'PURCHASE_INTENT'],
  ['ganna puluwanda', 'si', 'PURCHASE_INTENT'], ['mata bridal pack ekak ona', 'si', 'PURCHASE_INTENT'],
  ['ganan wadi', 'si', 'PRICE_OBJECTION'], ['godak ganan', 'si', 'PRICE_OBJECTION'],
  ['adu karanna puluwanda', 'si', 'DISCOUNT_REQUEST'], ['discount nadda', 'si', 'DISCOUNT_REQUEST'],
  ['offer ekak nadda', 'si', 'DISCOUNT_REQUEST'], ['aththatama hondada', 'si', 'PRODUCT_AUTHENTICITY'],
  ['meka original da', 'si', 'PRODUCT_AUTHENTICITY'], ['oyala certified da', 'si', 'PRODUCT_AUTHENTICITY'],
  ['mage parcel eka ko', 'si', 'ORDER_TRACKING'], ['mage order eka koheda', 'si', 'ORDER_TRACKING'],
  ['parcel eka awada', 'si', 'ORDER_TRACKING'], ['order eka ewuwada', 'si', 'ORDER_TRACKING'],
  ['epa', 'si', 'NOT_INTERESTED'], ['mata epa', 'si', 'NOT_INTERESTED'], ['passe balamu', 'si', 'NOT_INTERESTED'],
  ['danma epa', 'si', 'NOT_INTERESTED'], ['messages ewanna epa', 'si', 'UNSUBSCRIBE'],

  // --- TAMILISH / TANGLISH (70 distinct utterances) ---
  ['vanakkam', 'ta', 'GREETING'], ['vanakam', 'ta', 'GREETING'], ['epdi irukinga', 'ta', 'GREETING'],
  ['nalla irukingala', 'ta', 'GREETING'],
  ['ithu evvalavu', 'ta', 'PRICE_INQUIRY'], ['ithu ewlwu', 'ta', 'PRICE_INQUIRY'], ['ithu evalo', 'ta', 'PRICE_INQUIRY'],
  ['idhu evlo', 'ta', 'PRICE_INQUIRY'], ['evlo', 'ta', 'PRICE_INQUIRY'], ['evalo', 'ta', 'PRICE_INQUIRY'],
  ['vilai enna', 'ta', 'PRICE_INQUIRY'], ['price enna', 'ta', 'PRICE_INQUIRY'], ['ethana rs', 'ta', 'PRICE_INQUIRY'],
  ['cream evalo', 'ta', 'PRICE_INQUIRY'], ['bridal pack evlo', 'ta', 'PRICE_INQUIRY'], ['bridal combo evalo', 'ta', 'PRICE_INQUIRY'],
  ['enna products iruku', 'ta', 'GENERAL_PRODUCT_DISCOVERY'], ['vera products iruka', 'ta', 'OTHER_PRODUCTS_INQUIRY'],
  ['pudhu products enna', 'ta', 'NEW_PRODUCTS_INQUIRY'], ['puthu products iruka', 'ta', 'NEW_PRODUCTS_INQUIRY'],
  ['new products enna', 'ta', 'NEW_PRODUCTS_INQUIRY'], ['vera cream iruka', 'ta', 'OTHER_PRODUCTS_INQUIRY'],
  ['vera enna iruku', 'ta', 'OTHER_PRODUCTS_INQUIRY'], ['ellam products anuppunga', 'ta', 'GENERAL_PRODUCT_DISCOVERY'],
  ['ithula enna iruku', 'ta', 'PRODUCT_CONTENTS'], ['ithu enna cream', 'ta', 'PRODUCT_CONTENTS'],
  ['epdi use panrathu', 'ta', 'USAGE_INSTRUCTIONS'], ['ithu epdi use pananum', 'ta', 'USAGE_INSTRUCTIONS'],
  ['eppadi podanum', 'ta', 'USAGE_INSTRUCTIONS'], ['epdi apply panrathu', 'ta', 'USAGE_INSTRUCTIONS'],
  ['ethana time use pananum', 'ta', 'USAGE_INSTRUCTIONS'], ['morning podalama', 'ta', 'USAGE_INSTRUCTIONS'],
  ['night podalama', 'ta', 'USAGE_INSTRUCTIONS'], ['eppadi payanpaduthurathu', 'ta', 'USAGE_INSTRUCTIONS'],
  ['ninga enga', 'ta', 'LOCATION_INQUIRY'], ['neenga enga', 'ta', 'LOCATION_INQUIRY'], ['enga irukinga', 'ta', 'LOCATION_INQUIRY'],
  ['shop enga', 'ta', 'LOCATION_INQUIRY'], ['kadai enga iruku', 'ta', 'LOCATION_INQUIRY'],
  ['delivery iruka', 'ta', 'DELIVERY_INQUIRY'], ['delivery free ah', 'ta', 'DELIVERY_INQUIRY'],
  ['courier iruka', 'ta', 'DELIVERY_INQUIRY'], ['ethana naal aagum', 'ta', 'DELIVERY_INQUIRY'],
  ['jaffna ku delivery iruka', 'ta', 'DELIVERY_INQUIRY'], ['veetuku anuppuvingala', 'ta', 'DELIVERY_INQUIRY'],
  ['cod iruka', 'ta', 'PAYMENT_INQUIRY'], ['cash on delivery iruka', 'ta', 'PAYMENT_INQUIRY'],
  ['payment epdi', 'ta', 'PAYMENT_INQUIRY'], ['bank transfer panalama', 'ta', 'PAYMENT_INQUIRY'],
  ['enaku onnu venum', 'ta', 'PURCHASE_INTENT'], ['enakku ithu venum', 'ta', 'PURCHASE_INTENT'],
  ['enaku rendu venum', 'ta', 'PURCHASE_INTENT'], ['order podanum', 'ta', 'PURCHASE_INTENT'],
  ['order epdi panrathu', 'ta', 'PURCHASE_INTENT'], ['vaanganum', 'ta', 'PURCHASE_INTENT'],
  ['romba price', 'ta', 'PRICE_OBJECTION'], ['vilai athigam', 'ta', 'PRICE_OBJECTION'],
  ['konjam korakka mudiyuma', 'ta', 'DISCOUNT_REQUEST'], ['discount iruka', 'ta', 'DISCOUNT_REQUEST'],
  ['offer iruka', 'ta', 'DISCOUNT_REQUEST'], ['ithu original ah', 'ta', 'PRODUCT_AUTHENTICITY'],
  ['nalla irukuma', 'ta', 'PRODUCT_AUTHENTICITY'],
  ['en parcel enga', 'ta', 'ORDER_TRACKING'], ['order anupiyacha', 'ta', 'ORDER_TRACKING'],
  ['parcel vanthucha', 'ta', 'ORDER_TRACKING'], ['eppo varum', 'ta', 'ORDER_TRACKING'],
  ['venam', 'ta', 'NOT_INTERESTED'], ['enaku venam', 'ta', 'NOT_INTERESTED'],
  ['apram pakalam', 'ta', 'NOT_INTERESTED'], ['message pannathinga', 'ta', 'UNSUBSCRIBE'],

  // --- SINHALA SCRIPT (45 distinct utterances) ---
  ['ආයුබෝවන්', 'si', 'GREETING'], ['හෙලෝ', 'si', 'GREETING'],
  ['මේක කීයද?', 'si', 'PRICE_INQUIRY'], ['මිල කීයද?', 'si', 'PRICE_INQUIRY'], ['ගාන කීයද', 'si', 'PRICE_INQUIRY'],
  ['අලුත් නිෂ්පාදන මොනවද', 'si', 'NEW_PRODUCTS_INQUIRY'], ['වෙන නිෂ්පාදන මොනවද', 'si', 'OTHER_PRODUCTS_INQUIRY'],
  ['අනිත් නිෂ්පාදන පෙන්වන්න', 'si', 'OTHER_PRODUCTS_INQUIRY'], ['සියලු නිෂ්පාදන බලන්න', 'si', 'GENERAL_PRODUCT_DISCOVERY'],
  ['මේකේ මොනවද ඇතුළත්', 'si', 'PRODUCT_CONTENTS'], ['පාවිච්චි කරන්නේ කොහොමද?', 'si', 'USAGE_INSTRUCTIONS'],
  ['භාවිත කරන විදිහ', 'si', 'USAGE_INSTRUCTIONS'], ['ගාන්නේ කොහොමද', 'si', 'USAGE_INSTRUCTIONS'],
  ['ඔයාලා කොහෙද තියෙන්නේ', 'si', 'LOCATION_INQUIRY'], ['ඩිලිවරි නොමිලේද', 'si', 'DELIVERY_INQUIRY'],
  ['බෙදාහැරීම දවස් කීයක් යනවද', 'si', 'DELIVERY_INQUIRY'], ['මුදල් ගෙවන්නේ කොහොමද', 'si', 'PAYMENT_INQUIRY'],
  ['ඇණවුම් කරන්න ඕන', 'si', 'PURCHASE_INTENT'], ['ඕඩර් කරන්න', 'si', 'PURCHASE_INTENT'],
  ['ගන්න ඕන', 'si', 'PURCHASE_INTENT'], ['ගණන් වැඩි', 'si', 'PRICE_OBJECTION'],
  ['වට්ටම් නැද්ද', 'si', 'DISCOUNT_REQUEST'], ['අඩු කරන්න පුළුවන්ද', 'si', 'DISCOUNT_REQUEST'],
  ['සහතික කරලද', 'si', 'PRODUCT_AUTHENTICITY'], ['ලියාපදිංචිද', 'si', 'PRODUCT_AUTHENTICITY'],
  ['ඇත්තද මේක', 'si', 'PRODUCT_AUTHENTICITY'], ['රසායනික තියෙනවද', 'si', 'INGREDIENT_INQUIRY'],
  ['අමුද්‍රව්‍ය මොනවද', 'si', 'INGREDIENT_INQUIRY'], ['තෙල් සමට හොඳද', 'si', 'PRODUCT_SUITABILITY'],
  ['වියළි සමට සුදුසුද', 'si', 'PRODUCT_SUITABILITY'], ['සංවේදී සමට හොඳද', 'si', 'PRODUCT_SUITABILITY'],
  ['කුරුලෑ වලට හොඳද', 'si', 'PRODUCT_SUITABILITY'], ['ලප අඩු වෙනවද', 'si', 'PRODUCT_SUITABILITY'],
  ['ප්‍රතිඵල කවදාද', 'si', 'RESULTS_INQUIRY'], ['සුදු වෙනවද', 'si', 'RESULTS_INQUIRY'],
  ['ඡායාරූප එවන්න', 'si', 'REQUEST_PRODUCT_PHOTO'], ['වීඩියෝ එවන්න', 'si', 'REQUEST_PRODUCT_VIDEO'],
  ['පාර්සල් එක කොහෙද', 'si', 'ORDER_TRACKING'], ['කැඩිලා ආවා', 'si', 'COMPLAINT'],
  ['අසාත්මිකතාවයක් ආවා', 'si', 'ADVERSE_REACTION'], ['කණ්ඩායම අමතන්න', 'si', 'HUMAN_AGENT_REQUEST'],
  ['එපා', 'si', 'NOT_INTERESTED'], ['පස්සේ බලමු', 'si', 'NOT_INTERESTED'], ['නවත්වන්න', 'si', 'UNSUBSCRIBE'],
  ['වෙනස මොකක්ද', 'si', 'PRODUCT_COMPARISON'],

  // --- TAMIL SCRIPT (45 distinct utterances) ---
  ['வணக்கம்', 'ta', 'GREETING'],
  ['இது எவ்வளவு?', 'ta', 'PRICE_INQUIRY'], ['விலை என்ன?', 'ta', 'PRICE_INQUIRY'], ['எத்தனை ரூபா', 'ta', 'PRICE_INQUIRY'],
  ['புதிய தயாரிப்புகள் என்ன', 'ta', 'NEW_PRODUCTS_INQUIRY'], ['வேறு தயாரிப்புகள் உள்ளதா', 'ta', 'OTHER_PRODUCTS_INQUIRY'],
  ['என்ன தயாரிப்புகள் உள்ளது', 'ta', 'GENERAL_PRODUCT_DISCOVERY'], ['அனைத்து பொருட்கள் காட்டுங்கள்', 'ta', 'GENERAL_PRODUCT_DISCOVERY'],
  ['இதில் என்ன இருக்கு', 'ta', 'PRODUCT_CONTENTS'], ['எப்படி பயன்படுத்துவது', 'ta', 'USAGE_INSTRUCTIONS'],
  ['பயன்படுத்தும் முறை என்ன', 'ta', 'USAGE_INSTRUCTIONS'], ['எப்படி போடணும்', 'ta', 'USAGE_INSTRUCTIONS'],
  ['நீங்கள் எங்கே இருக்கிறீர்கள்', 'ta', 'LOCATION_INQUIRY'], ['கடை எங்கே உள்ளது', 'ta', 'LOCATION_INQUIRY'],
  ['டெலிவரி இலவசமா', 'ta', 'DELIVERY_INQUIRY'], ['எத்தனை நாள் ஆகும்', 'ta', 'DELIVERY_INQUIRY'],
  ['பணம் எப்படி செலுத்துவது', 'ta', 'PAYMENT_INQUIRY'], ['ஆர்டர் செய்ய வேண்டும்', 'ta', 'PURCHASE_INTENT'],
  ['எனக்கு ஒன்று வேணும்', 'ta', 'PURCHASE_INTENT'], ['விலை குறைக்க முடியுமா', 'ta', 'DISCOUNT_REQUEST'],
  ['தள்ளுபடி உள்ளதா', 'ta', 'DISCOUNT_REQUEST'], ['இது உண்மையானதா', 'ta', 'PRODUCT_AUTHENTICITY'],
  ['நம்பிக்கையானதா', 'ta', 'PRODUCT_AUTHENTICITY'], ['ரசாயனம் உள்ளதா', 'ta', 'INGREDIENT_INQUIRY'],
  ['மூலிகை பொருட்களா', 'ta', 'INGREDIENT_INQUIRY'], ['பக்க விளைவு உள்ளதா', 'ta', 'INGREDIENT_INQUIRY'],
  ['எண்ணெய் சருமத்திற்கு ஏற்றதா', 'ta', 'PRODUCT_SUITABILITY'], ['வறண்ட சருமத்திற்கு நல்லதா', 'ta', 'PRODUCT_SUITABILITY'],
  ['பரு உள்ளவர்களுக்கு நல்லதா', 'ta', 'PRODUCT_SUITABILITY'], ['கரும்புள்ளி குறையுமா', 'ta', 'PRODUCT_SUITABILITY'],
  ['பொலிவு கிடைக்குமா', 'ta', 'RESULTS_INQUIRY'], ['மாற்றம் தெரியுமா', 'ta', 'RESULTS_INQUIRY'],
  ['போட்டோ அனுப்புங்கள்', 'ta', 'REQUEST_PRODUCT_PHOTO'], ['படம் காட்டுங்கள்', 'ta', 'REQUEST_PRODUCT_PHOTO'],
  ['வீடியோ அனுப்புங்கள்', 'ta', 'REQUEST_PRODUCT_VIDEO'], ['என் பார்சல் எங்கே', 'ta', 'ORDER_TRACKING'],
  ['பொருள் உடைந்திருந்தது', 'ta', 'COMPLAINT'], ['எரிச்சல் ஏற்படுகிறது', 'ta', 'ADVERSE_REACTION'],
  ['அலர்ஜி வந்தது', 'ta', 'ADVERSE_REACTION'], ['குழுவுடன் பேச வேண்டும்', 'ta', 'HUMAN_AGENT_REQUEST'],
  ['வேண்டாம்', 'ta', 'NOT_INTERESTED'], ['அப்புறம் பார்க்கலாம்', 'ta', 'NOT_INTERESTED'],
  ['நிறுத்து', 'ta', 'UNSUBSCRIBE'], ['ஒப்பீடு சொல்லுங்கள்', 'ta', 'PRODUCT_COMPARISON'],
  ['பொருட்கள் என்ன', 'ta', 'PRODUCT_CONTENTS'],

  // --- ENGLISH, BROKEN ENGLISH & MIXED (65 distinct utterances) ---
  ['hw mch', 'en', 'PRICE_INQUIRY'], ['hm price', 'en', 'PRICE_INQUIRY'], ['prise', 'en', 'PRICE_INQUIRY'],
  ['h much', 'en', 'PRICE_INQUIRY'], ['how much is this', 'en', 'PRICE_INQUIRY'], ['what is the cost', 'en', 'PRICE_INQUIRY'],
  ['how use', 'en', 'USAGE_INSTRUCTIONS'], ['how apply dis', 'en', 'USAGE_INSTRUCTIONS'], ['how to use cream', 'en', 'USAGE_INSTRUCTIONS'],
  ['send me 1', 'en', 'PURCHASE_INTENT'], ['want 2 pcs', 'en', 'PURCHASE_INTENT'], ['i want to order one', 'en', 'PURCHASE_INTENT'],
  ['buy bridal pack', 'en', 'PURCHASE_INTENT'], ['book one pinky cream', 'en', 'PURCHASE_INTENT'],
  ['delivry free?', 'en', 'DELIVERY_INQUIRY'], ['delivery chg', 'en', 'DELIVERY_INQUIRY'], ['how many days to deliver', 'en', 'DELIVERY_INQUIRY'],
  ['shipping to kandy?', 'en', 'DELIVERY_INQUIRY'], ['courier charge?', 'en', 'DELIVERY_INQUIRY'],
  ['u shop where', 'en', 'LOCATION_INQUIRY'], ['location pls', 'en', 'LOCATION_INQUIRY'], ['where is your store', 'en', 'LOCATION_INQUIRY'],
  ['any discnt', 'en', 'DISCOUNT_REQUEST'], ['too much price', 'en', 'PRICE_OBJECTION'], ['very expensive', 'en', 'PRICE_OBJECTION'],
  ['new products?', 'en', 'NEW_PRODUCTS_INQUIRY'], ['latest products', 'en', 'NEW_PRODUCTS_INQUIRY'], ['new arrivals', 'en', 'NEW_PRODUCTS_INQUIRY'],
  ['other products', 'en', 'OTHER_PRODUCTS_INQUIRY'], ['more products please', 'en', 'OTHER_PRODUCTS_INQUIRY'],
  ['all products', 'en', 'GENERAL_PRODUCT_DISCOVERY'], ['show catalogue', 'en', 'GENERAL_PRODUCT_DISCOVERY'],
  ['popular products', 'en', 'GENERAL_PRODUCT_DISCOVERY'], ['compare bridal vs pinky', 'en', 'PRODUCT_COMPARISON'],
  ['what is inside bridal combo', 'en', 'PRODUCT_CONTENTS'], ['ingredients list please', 'en', 'INGREDIENT_INQUIRY'],
  ['any bleaching chemicals?', 'en', 'INGREDIENT_INQUIRY'], ['is it original?', 'en', 'PRODUCT_AUTHENTICITY'],
  ['is it genuine brand?', 'en', 'PRODUCT_AUTHENTICITY'], ['safe for oily skin?', 'en', 'PRODUCT_SUITABILITY'],
  ['good for sensitive skin?', 'en', 'PRODUCT_SUITABILITY'], ['good for acne scars?', 'en', 'PRODUCT_SUITABILITY'],
  ['send actual photo', 'en', 'REQUEST_PRODUCT_PHOTO'], ['real photo pls', 'en', 'REQUEST_PRODUCT_PHOTO'],
  ['send usage video', 'en', 'REQUEST_PRODUCT_VIDEO'], ['cash on delivery available?', 'en', 'PAYMENT_INQUIRY'],
  ['can i pay bank transfer?', 'en', 'PAYMENT_INQUIRY'], ['where is my order', 'en', 'ORDER_TRACKING'],
  ['track parcel', 'en', 'ORDER_TRACKING'], ['received damaged jar', 'en', 'COMPLAINT'],
  ['i want refund', 'en', 'COMPLAINT'], ['skin burning and rash', 'en', 'ADVERSE_REACTION'],
  ['allergic reaction redness', 'en', 'ADVERSE_REACTION'], ['speak to human agent', 'en', 'HUMAN_AGENT_REQUEST'],
  ['call me please', 'en', 'HUMAN_AGENT_REQUEST'], ['no thanks', 'en', 'NOT_INTERESTED'],
  ['not interested', 'en', 'NOT_INTERESTED'], ['stop', 'en', 'UNSUBSCRIBE'], ['unsubscribe', 'en', 'UNSUBSCRIBE'],
  // Mixed-language sentences
  ['new products monada', 'si', 'NEW_PRODUCTS_INQUIRY'], ['delivery to colombo free da', 'si', 'DELIVERY_INQUIRY'],
  ['how use karanne?', 'si', 'USAGE_INSTRUCTIONS'], ['order panrathu how', 'ta', 'PURCHASE_INTENT'],
  ['price eka kyda delivery free da', 'si', 'PRICE_INQUIRY'], ['cod iruka delivery free ah', 'ta', 'PAYMENT_INQUIRY']
]

test(`300+ Multilingual Benchmark (${CASES.length} distinct Sri Lankan utterances) meets Section 30 accuracy targets`, async () => {
  assert.ok(CASES.length >= 300, `Expected >= 300 test cases, got ${CASES.length}`)

  let langPass = 0
  let intentPass = 0
  let respLangPass = 0
  let noForeignPass = 0
  let noUnrelatedBridalPass = 0
  const failures = []

  const defaultCtx = { active_product_id: 'PINKY_CREAM', sales_stage: 'ENGAGED' }

  for (const [utterance, expectedLang, expectedIntent] of CASES) {
    const lp = detectLanguageProfile(utterance, {})
    const intents = classifyDeterministicIntents(utterance, '', 'ENGAGED')

    const lOk = lp.detected_language === expectedLang
    const iOk = intents.includes(expectedIntent)
    if (lOk) langPass++
    if (iOk) intentPass++

    // Run full engine turn on every utterance to verify response language, foreign script, and zero unrelated Bridal promos
    const ctx = ['NEW_PRODUCTS_INQUIRY', 'OTHER_PRODUCTS_INQUIRY', 'GENERAL_PRODUCT_DISCOVERY'].includes(expectedIntent)
      ? { active_product_id: null, sales_stage: 'BROWSING' }
      : defaultCtx
    const out = await processSalesTurn({ chat: ctx, message: mkMsg(utterance), apiKey: '' })

    const rLangOk = out.chatPatch.detected_language === expectedLang && out.validation.valid
    if (rLangOk) respLangPass++
    if (!hasForeignScript(out.text)) noForeignPass++

    const bridalLeak = expectedIntent === 'NEW_PRODUCTS_INQUIRY' && /Bridal Combo|9,799/i.test(out.text)
    if (!bridalLeak) noUnrelatedBridalPass++

    if (!lOk || !iOk || !rLangOk || bridalLeak) {
      failures.push({ utterance, expectedLang, gotLang: lp.detected_language, expectedIntent, gotIntents: intents, bridalLeak })
    }
  }

  const total = CASES.length
  const langPct = (langPass / total) * 100
  const intentPct = (intentPass / total) * 100
  const respPct = (respLangPass / total) * 100

  console.log(`\n📊 MULTILINGUAL BENCHMARK RESULTS (${total} distinct cases):`)
  console.log(`   Language classification : ${langPass}/${total} (${langPct.toFixed(2)}%) [Target >= 98%]`)
  console.log(`   Intent classification   : ${intentPass}/${total} (${intentPct.toFixed(2)}%) [Target >= 95%]`)
  console.log(`   Response lang & gate    : ${respLangPass}/${total} (${respPct.toFixed(2)}%) [Target >= 98%]`)
  console.log(`   Zero foreign script     : ${noForeignPass}/${total} (100%)`)
  console.log(`   Zero unrelated Bridal   : ${noUnrelatedBridalPass}/${total} (100%)`)
  if (failures.length) console.log('   Failures sample:', JSON.stringify(failures.slice(0, 10)))

  assert.ok(langPct >= 98, `Language accuracy ${langPct.toFixed(2)}% below 98%`)
  assert.ok(intentPct >= 95, `Intent accuracy ${intentPct.toFixed(2)}% below 95%`)
  assert.ok(respPct >= 98, `Response language accuracy ${respPct.toFixed(2)}% below 98%`)
  assert.equal(noForeignPass, total)
  assert.equal(noUnrelatedBridalPass, total)
})
