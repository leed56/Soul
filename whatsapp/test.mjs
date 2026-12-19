import assert from 'node:assert/strict'
import { test } from 'node:test'
import { reply } from './flow.mjs'
import { matchLocalFaq, answerClientQuestion, hasForeignScript } from './ai.mjs'

const msg = body => ({ text: { body } })
const btn = (id, title = '') => ({ interactive: { type: 'button_reply', button_reply: { id, title } } })

test('handles direct greetings and messy Singlish questions on dedicated bot line', async () => {
  const greet = reply(null, msg('kohmd?'))
  assert.equal(greet.stage, 'details')
  assert.equal(greet.lang, 'si')
  assert.equal(greet.buttons.length, 3)

  const q1 = reply(null, msg('meka hodaida'))
  assert.equal(q1.needsAI, true)
  assert.equal(q1.lang, 'si')
  const a1 = await answerClientQuestion(q1.question, q1.lang, '')
  assert.ok(a1 && a1.includes('AM Soul Mate'))

  const q2 = reply(null, msg('kohmad use karann e'))
  assert.equal(q2.needsAI, true)
  assert.equal(q2.lang, 'si')
  const a2 = await answerClientQuestion(q2.question, q2.lang, '')
  assert.ok(a2 && a2.includes('දවස් 3න්'))
})

test('4-step English and Sinhala ad closing flows with interactive buttons', () => {
  for (const [id, lang] of [['120251006492950585', 'si'], ['120251006492840585', 'en']]) {
    // Step 1: Ad click -> Offer + 3 interactive buttons (each <= 20 chars)
    const first = reply(null, { ...msg('Hi'), referral: { source_id: id } })
    assert.equal(first.lang, lang)
    assert.equal(first.stage, 'details')
    assert.match(first.text, /9,799/)
    assert.equal(first.buttons.length, 3)
    for (const b of first.buttons) assert.ok(b.title.length <= 20, `Button too long: ${b.title}`)

    // Step 2a: Delivery & COD via text '2' and interactive button
    assert.equal(reply(first, msg('2')).stage, 'details')
    const delBtn = reply(first, btn('delivery', 'Delivery'))
    assert.equal(delBtn.stage, 'details')
    assert.equal(delBtn.buttons.length, 2)

    // Step 2b: Human handoff via '3' and interactive button
    assert.equal(reply(first, msg('3')).stage, 'manual')
    assert.equal(reply(first, btn('human', 'Team')).stage, 'manual')

    // Opt-out
    assert.equal(reply(first, msg('stop')).text, undefined)

    // Step 3: Order intent via '1' and interactive button
    const addressFromText = reply(first, msg('1'))
    assert.equal(addressFromText.stage, 'address')
    const addressFromBtn = reply(first, btn('order', 'Order Now'))
    assert.equal(addressFromBtn.stage, 'address')

    // Question during address step (including Tanglish without '?') routes to Q&A instead of saving bad order
    const midQuestion = reply(addressFromBtn, msg('neenga ennga'))
    assert.equal(midQuestion.stage, 'address')
    assert.equal(midQuestion.needsAI, true)

    // Step 4: Valid address -> confirmed order; quiet on random chatter, but restarts cleanly on fresh greeting
    const order = reply(addressFromBtn, msg('Nimali Perera, 42 Galle Road, Colombo 03'))
    assert.equal(order.stage, 'order')
    assert.equal(order.orderDetails, 'Nimali Perera, 42 Galle Road, Colombo 03')
    assert.equal(reply(order, msg('thanks')), undefined)
    assert.equal(reply(order, msg('kohmada')).stage, 'details')
  }
})

test('built-in FAQ answers common Sinhala, Singlish, and English questions without API key', async () => {
  // Skin type (Singlish & English)
  const q1 = await answerClientQuestion('Oily skin walata hodada?', 'si', '')
  assert.ok(q1 && q1.includes('100%'))

  const q2 = await answerClientQuestion('Is it safe for sensitive skin?', 'en', '')
  assert.ok(q2 && /patch test/i.test(q2))

  // Real Singlish bride message with typos ("Komada us knne mk wenne kochchra klekin up wenawada skin eka")
  const qReal = await answerClientQuestion('Komada us knne mk wenne kochchra klekin up wenawada skin eka', 'si', '')
  assert.ok(qReal && qReal.includes('දවස් 3න්') && qReal.includes('Wedding'))

  // How to use (Sinhala & English)
  const q3 = matchLocalFaq('පාවිච්චි කරන්නේ කොහොමද?', 'si')
  assert.ok(q3 && q3.includes('Kumkumadi') && q3.includes('දවස් 3න්'))

  const q4 = matchLocalFaq('How to use the bridal pack?', 'en')
  assert.ok(q4 && q4.includes('Morning:') && q4.includes('3 days'))

  // Delivery days
  const q5 = matchLocalFaq('Kandy walata dawas keeyak yanawada?', 'si')
  assert.ok(q5 && q5.includes('1–3'))

  // Out-of-scope question returns null (triggers clean human handoff)
  const unknown = await answerClientQuestion('Can I become a wholesale distributor?', 'en', '')
  assert.equal(unknown, null)
})

test('foreign-script guard blocks Bengali/garbage leaks and answers certified question cleanly', async () => {
  // Exact Bengali leak reported by user ("බ্লিචින්") MUST be rejected
  assert.equal(hasForeignScript('කිසිදු හානිකර බ্লিචින් රසායනික'), true)
  // Valid Sinhala + ZWJ + English + Emoji MUST pass
  assert.equal(hasForeignScript('අපගේ 100% ස්වාභාවික හර්බල් බියුටි Bridal Pack ✨'), false)

  const cert = reply(null, msg('oyala certified da'))
  assert.equal(cert.lang, 'si')
  const ans = await answerClientQuestion(cert.question, cert.lang, '')
  assert.ok(ans && ans.includes('AM Soul Mate (Pvt) Ltd'))
  assert.equal(hasForeignScript(ans), false)
})

test('4-step Pinky Face Cream ad flows (English, Sinhala, Tamil) linked to Meta Ad IDs', async () => {
  const pinkyAds = [
    ['120251050952580585', 'en', 'Hi 😍 I want to order the Rs. 4,800 Pinky Face Cream. Please send details.'],
    ['120251050167620585', 'en', 'Hi 💕 I want to order the Rs. 4,800 Pinky Face Cream (Free Delivery). Please send details!'],
    ['120251050167820585', 'si', 'හෙලෝ 💕 රු. 4,800 Pinky Face Cream එක (නොමිලේ ඩිලිවරි) ගැන විස්තර එවන්න පුළුවන්ද?'],
    ['120251050168080585', 'ta', 'வணக்கம் 💕 Rs. 4,800 Pinky Face Cream (இலவச டெலிவரி) பற்றிய விவரங்கள் அனுப்ப முடியுமா?']
  ]
  for (const [id, lang, starter] of pinkyAds) {
    // Step 1: Ad click -> Rs. 4,800 Pinky Face Cream offer + 3 buttons <= 20 chars
    const first = reply(null, { ...msg(starter), referral: { source_id: id } })
    assert.equal(first.lang, lang)
    assert.equal(first.product, 'pinky')
    assert.equal(first.stage, 'pinky:details')
    assert.match(first.text, /4,800/)
    assert.equal(first.buttons.length, 3)
    for (const b of first.buttons) assert.ok(b.title.length <= 20, `Button too long: ${b.title}`)

    // Step 2a: Delivery & COD button
    const del = reply(first, btn('delivery', 'Delivery'))
    assert.equal(del.stage, 'pinky:details')
    assert.match(del.text, /4,800/)

    // Step 2b: Product-specific FAQ without API key
    const faq = await answerClientQuestion('How to use?', lang, '', 'pinky')
    assert.ok(faq && faq.includes('4,800'))
    assert.equal(hasForeignScript(faq), false)

    // Step 3: Order intent -> address request
    const addr = reply(first, btn('order', 'Order Now'))
    assert.equal(addr.stage, 'pinky:address')
    assert.match(addr.text, /4,800/)

    // Step 4: Valid address -> order confirmed with Pinky Face Cream productLabel & preserved language
    const order = reply(addr, msg('Kavitha Raj, 18 Main Street, Jaffna'))
    assert.equal(order.stage, 'order')
    assert.equal(order.lang, lang)
    assert.equal(order.product, 'pinky')
    assert.equal(order.productLabel, 'Master Pinky Face Cream (Rs. 4,800)')
    assert.equal(order.orderDetails, 'Kavitha Raj, 18 Main Street, Jaffna')
  }

  // Audit regressions: Singlish question during address step must NOT save fake order, and lapa FAQ hits locally
  const midQ = reply({ stage: 'pinky:address', lang: 'si' }, msg('oily skin walata hodada'))
  assert.equal(midQ.stage, 'pinky:address')
  assert.equal(midQ.needsAI, true)
  const lapaAns = await answerClientQuestion('lapa adu wenawada?', 'si', '', 'pinky')
  assert.ok(lapaAns && lapaAns.includes('අඳුරු ලප'))
})
