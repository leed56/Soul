// AM Soul Mate — Default Verified Business Configuration, Campaigns, Knowledge, Media & Multilingual Dictionary
// Live values stored in Supabase ALWAYS override these defaults when DB is connected.

export const DEFAULT_SETTINGS = {
  ai_enabled: true,
  business_name: 'AM Soul Mate (Pvt) Ltd',
  business_location: 'Addalachenai, Eastern Province, Sri Lanka',
  website_url: 'https://amsoulmate.com',
  cod_enabled: true,
  quiet_hours_start: '22:00',
  quiet_hours_end: '07:30',
  timezone: 'Asia/Colombo',
  followup_hours: [2, 20, 48],
  followup_enabled: true,
  approved_marketing_template: '',
  send_media_enabled: true,
  escalate_on_adverse_reaction: true,
  escalate_on_complaint: true,
  escalate_on_discount_request: false
}

export const DEFAULT_CAMPAIGNS = [
  {
    id: 'CAMP_BRIDAL_COMBO',
    name: 'Bridal Combo — LKR 9,799',
    product_id: 'BRIDAL_COMBO',
    ad_ids: ['120251006492840585', '120251006492950585', '120251006339970585'],
    selling_price: 9799,
    delivery_charge: 0,
    free_delivery: true,
    complimentary_gift: 'Lip Balm',
    in_stock: true,
    cod_enabled: true,
    media_url: 'https://www.amsoulmate.com/images/kumkumadi_serum.jpg',
    video_url: null,
    active: true,
    ai_enabled: true,
    ad_spend_lkr: 0
  },
  {
    id: 'CAMP_PINKY_CREAM',
    name: 'Pinky Whitening Face Cream — LKR 4,800',
    product_id: 'PINKY_CREAM',
    ad_ids: ['120251050952580585', '120251050167620585', '120251050167820585', '120251050168080585'],
    selling_price: 4800,
    delivery_charge: 0,
    free_delivery: true,
    complimentary_gift: null,
    in_stock: true,
    cod_enabled: true,
    media_url: 'https://www.amsoulmate.com/images/pinky_whitening_cream.jpg',
    video_url: null,
    active: true,
    ai_enabled: true,
    ad_spend_lkr: 0
  }
]

export const DEFAULT_KNOWLEDGE = {
  BRIDAL_COMBO: {
    product_id: 'BRIDAL_COMBO',
    names: {
      en: 'Bridal Combo',
      si: 'බ්‍රයිඩල් කොම්බෝ පැක් එක (Bridal Combo)',
      singlish: 'Bridal Combo eka',
      ta: 'பிரைடல் காம்போ (Bridal Combo)',
      tamilish: 'Bridal Combo'
    },
    size_info: '5 Full-Size Skincare Products + Complimentary Lip Balm',
    contents: [
      'Rice Water Face Wash',
      'Rose Face Toner',
      'Kumkumadi Thailam Face Serum',
      'Butterfly Pea Glass Skin Gel',
      'Pinky Whitening Face Cream (40g)',
      'Complimentary Lip Balm'
    ],
    descriptions: {
      en: 'Complete 5-step Sri Lankan herbal skincare collection crafted to cleanse, hydrate, nourish, and support a soft natural glow for your special day.',
      si: 'ඔබේ විශේෂ දිනයට සම පිරිසිදු කර, පෝෂණය කර ස්වාභාවික දීප්තිමත් පෙනුමක් ලබාගැනීමට ශ්‍රී ලංකාවේ හර්බල් අමුද්‍රව්‍ය වලින් සාදා ඇති Full-Size නිෂ්පාදන 5ක සම්පූර්ණ පැක් එකක්.',
      singlish: 'Obe special day ekata skin eka clean karala, hydrate karala natural glow ekak ganna Sri Lankan herbal full-size products 5ka complete pack ekak.',
      ta: 'உங்கள் விசேட நாளுக்காக சருமத்தைச் சுத்தப்படுத்தி, ஈரப்பதத்துடன் இயற்கையான பொலிவைப் பெற இலங்கையில் மூலிகைகளால் தயாரிக்கப்பட்ட 5 முழு அளவு தயாரிப்புத் தொகுப்பு.',
      tamilish: 'Unga special day-ku skin-a clean panni, hydrate panni natural glow kidaikka Sri Lankan herbal full-size 5 products irukkura complete pack.'
    },
    ingredients: 'Rice Water extract, Damask Rose Hydrosol, Kashmiri Saffron (Kumkumadi), Butterfly Pea extract, Lotus Petal extract, Rose Hip Oil, Vitamin E, Shea Butter, Beetroot extract.',
    usage_instructions: {
      en: '☀️ Morning: Wash with Rice Water Face Wash → Spritz Rose Face Toner → Apply Butterfly Pea Glass Skin Gel.\n🌙 Night: Wash → Rose Toner → Gently massage 2–3 drops of Kumkumadi Thailam Serum → Finish with Pinky Whitening Face Cream.\n💋 Apply Lip Balm anytime.',
      si: '☀️ උදේට: Rice Water Face Wash වලින් මුහුණ සෝදා → Rose Face Toner ගල්වා → Butterfly Pea Gel ගල්වන්න.\n🌙 රෑට: මුහුණ සෝදා → Rose Toner → Kumkumadi Serum බින්දු 2–3ක් මෘදුව සම්බාහනය කර → Pinky Face Cream ගල්වන්න.\n💋 Lip Balm එක ඕනෑම වෙලාවක භාවිත කරන්න.',
      singlish: '☀️ Ude: Rice Water Face Wash walin muna sodala → Rose Face Toner → Butterfly Pea Gel ganna.\n🌙 Raata: Muna sodala → Rose Toner → Kumkumadi Serum drops 2–3k massage karala → Pinky Face Cream ganna.\n💋 Lip Balm eka onama welawaka use karanna puluwan.',
      ta: '☀️ காலை: Rice Water Face Wash கொண்டு கழுவி → Rose Face Toner → Butterfly Pea Gel தடவவும்.\n🌙 இரவு: முகம் கழுவி → Rose Toner → 2–3 துளி Kumkumadi Serum மென்மையாக மசாஜ் செய்து → Pinky Face Cream தடவவும்.\n💋 Lip Balm எப்போது வேண்டுமானாலும் பயன்படுத்தலாம்.',
      tamilish: '☀️ Kaalai: Rice Water Face Wash-la mugam kazhuvittu → Rose Face Toner → Butterfly Pea Gel podunga.\n🌙 Night: Mugam kazhuvittu → Rose Toner → 2–3 drops Kumkumadi Serum massage pannittu → Pinky Face Cream podunga.\n💋 Lip Balm eppo venalum use pannalam.'
    },
    warnings: {
      en: 'For external cosmetic use only. We recommend a quick patch test first if you have sensitive skin. Discontinue use and consult a doctor if irritation occurs.',
      si: 'බාහිර භාවිතයට පමණයි. සංවේදී සමක් නම් පළමුව සුළු ප්‍රමාණයක් අත්හදා බලන්න (patch test). කිසියම් අසාත්මිකතාවයක් ඇති වුවහොත් භාවිතය නවතා වෛද්‍ය උපදෙස් ලබාගන්න.',
      singlish: 'External cosmetic use walata witharai. Sensitive skin nam mulin podi patch test ekak karala balanna. Irritation ekak aawoth nawathwala doctor kenek hambuwenna.',
      ta: 'வெளிப்புறப் பயன்பாட்டிற்கு மட்டுமே. உணர்திறன் சருமம் என்றால் முதலில் சிறிதளவு பரிசோதித்துப் பார்க்கவும். எரிச்சல் ஏற்பட்டால் நிறுத்தி மருத்துவ ஆலோசனை பெறவும்.',
      tamilish: 'External use-ku mattum thaan. Sensitive skin na mudhalla chinna patch test panni paarunga. Irritation vandha stop pannittu doctor-a paarunga.'
    },
    storage_info: 'Store in a cool, dry place away from direct sunlight. Close lids tightly after use.',
    expiry_info: 'Best used within 12 months from manufacturing date printed on each jar.',
    verified_claims: [
      '100% Sri Lankan herbal cosmetic formulation',
      'No harsh bleaching chemicals or mercury added',
      'Supports softer, hydrated, naturally brighter-looking skin with regular daily care'
    ],
    delivery_info: {
      en: 'FREE islandwide delivery across Sri Lanka within 1–3 working days.',
      si: 'දිවයින පුරා ඕනෑම ප්‍රදේශයකට වැඩ කරන දින 1–3 කින් නොමිලේ ඩිලිවරි.',
      singlish: 'Lankawa purama wada karana dawas 1–3 kin FREE delivery denawa.',
      ta: 'இலங்கை முழுவதும் 1–3 வேலை நாட்களில் இலவச டெலிவரி.',
      tamilish: 'Sri Lanka full-a 1–3 working days-la FREE delivery irukku.'
    },
    payment_methods: ['COD'],
    return_policy: {
      en: 'If a product arrives damaged or incorrect, message us within 48 hours with a photo for a free replacement.',
      si: 'භාණ්ඩය හානි වී හෝ වැරදි ලෙස ලැබුණහොත් පැය 48ක් ඇතුළත ඡායාරූපයක් එවන්න — නොමිලේ මාරු කර දෙනවා.',
      ta: 'பொருள் சேதமடைந்திருந்தால் அல்லது தவறாக வந்தால் 48 மணி நேரத்திற்குள் புகைப்படம் அனுப்புங்கள் — இலவசமாக மாற்றித் தருவோம்.'
    }
  },
  PINKY_CREAM: {
    product_id: 'PINKY_CREAM',
    names: {
      en: 'Pinky Whitening Face Cream',
      si: 'Pinky Whitening Face Cream (40g)',
      singlish: 'Pinky Whitening Face Cream eka (40g)',
      ta: 'Pinky Whitening Face Cream (40g)',
      tamilish: 'Pinky Whitening Face Cream (40g)'
    },
    size_info: '40g Full-Size Jar',
    contents: ['Master Whitening Pinky Face Cream (40g full-size jar)'],
    descriptions: {
      en: 'Velvety 40g Sri Lankan herbal face cream crafted with Kashmiri Saffron, Lotus Petal Extract, Rose Hip Oil & Vitamin E to deeply nourish skin, help reduce dullness & dark spots, and support a soft natural rosy glow.',
      si: 'කුංකුම (Saffron), නෙළුම් සාරය, Rose Hip Oil සහ Vitamin E අඩංගු 40g ශ්‍රී ලාංකික හර්බල් ක්‍රීම් එකක්. අඳුරු ලප අඩු කරගැනීමට සහ ස්වාභාවික රෝස පැහැති දීප්තියක් ලබාගැනීමට උපකාරී වේ.',
      singlish: 'Kashmiri Saffron, Lotus Petal Extract, Rose Hip Oil & Vitamin E adangu 40g Sri Lankan herbal cream ekak. Dark spots adu karagena soft natural rosy glow ekak ganna udaw wenawa.',
      ta: 'குங்குமப்பூ (Saffron), தாமரை சாறு, Rose Hip Oil & Vitamin E நிறைந்த 40g இலங்கை மூலிகை கிரீம். கரும்புள்ளிகளைக் குறைத்து இயற்கையான மென்மையான ரோஸ் பொலிவைப் பெற உதவும்.',
      tamilish: 'Kashmiri Saffron, Lotus Petal Extract, Rose Hip Oil & Vitamin E irukkura 40g Sri Lankan herbal cream. Dark spots kurachu soft natural rosy glow kidaikka udhavum.'
    },
    ingredients: 'Lotus Petal Extract, Kashmiri Saffron (Kumkuma), Rose Hip Oil, Herbal Kojic Complex, Vitamin E, Shea Butter.',
    usage_instructions: {
      en: '1. Wash and gently pat your face dry.\n2. Dot a small amount across forehead, cheeks, and neck and massage gently upward until absorbed.\n3. Use daily at night (or morning with sunscreen) for best care.',
      si: '1. මුහුණ පිරිසිදුව සෝදා තෙත මාත්තු කරන්න.\n2. ක්‍රීම් සුළු ප්‍රමාණයක් නළල, කම්මුල් සහ බෙල්ලේ තවරා මෘදුව උඩු අතට සම්බාහනය කරන්න.\n3. හොඳම ප්‍රතිඵල සඳහා දිනපතා රාත්‍රියේ (හෝ උදේට sunscreen සමඟ) භාවිත කරන්න.',
      singlish: '1. Muna clean karala sodala thetha maththu karanna.\n2. Cream podi pramanayak nalala, kammul saha belle thawarala soft-a udu athata massage karanna.\n3. Daily raata (nathnam ude sunscreen ekka) use karanna.',
      ta: '1. முகத்தைச் சுத்தமாகக் கழுவி மெதுவாகத் துடைக்கவும்.\n2. சிறிதளவு கிரீமை நெற்றி, கன்னங்கள் மற்றும் கழுத்தில் தடவி மென்மையாக மேல்நோக்கி மசாஜ் செய்யவும்.\n3. தினமும் இரவில் (அல்லது காலையில் sunscreen உடன்) பயன்படுத்தவும்.',
      tamilish: '1. Mugatha clean-a kazhuvittu soft-a thudachukkonga.\n2. Konjam cream eduthu forehead, cheeks, neck-la pottu mella mela nokki massage pannunga.\n3. Daily night (illa morning sunscreen oda) use pannunga.'
    },
    warnings: {
      en: 'For external cosmetic use only. Do a small patch test first if you have sensitive skin. Discontinue use and consult a doctor if irritation occurs.',
      si: 'බාහිර භාවිතයට පමණයි. සංවේදී සමක් නම් පළමුව සුළු ප්‍රමාණයක් අත්හදා බලන්න. අසාත්මිකතාවයක් ඇති වුවහොත් භාවිතය නවතා වෛද්‍ය උපදෙස් ගන්න.',
      singlish: 'External cosmetic use walata witharai. Sensitive skin nam mulin podi patch test ekak karanna. Irritation ekak aawoth nawathwala doctor kenek hambuwenna.',
      ta: 'வெளிப்புறப் பயன்பாட்டிற்கு மட்டுமே. உணர்திறன் சருமம் என்றால் முதலில் சிறிதளவு பரிசோதித்துப் பார்க்கவும். எரிச்சல் ஏற்பட்டால் நிறுத்தி மருத்துவ ஆலோசனை பெறவும்.',
      tamilish: 'External use-ku mattum thaan. Sensitive skin na mudhalla patch test panni paarunga. Irritation vandha stop pannittu doctor-a paarunga.'
    },
    storage_info: 'Store in a cool, dry place away from direct sunlight. Keep lid tightly closed.',
    expiry_info: 'Best used within 12 months from manufacturing date printed on the jar.',
    verified_claims: [
      '40g full-size jar crafted with Sri Lankan herbal extracts',
      'No harsh bleaching chemicals or mercury added',
      'Helps soften skin, support even tone, and improve natural radiance with consistent use'
    ],
    delivery_info: {
      en: 'FREE islandwide delivery across Sri Lanka within 1–3 working days.',
      si: 'දිවයින පුරා ඕනෑම ප්‍රදේශයකට වැඩ කරන දින 1–3 කින් නොමිලේ ඩිලිවරි.',
      singlish: 'Lankawa purama wada karana dawas 1–3 kin FREE delivery denawa.',
      ta: 'இலங்கை முழுவதும் 1–3 வேலை நாட்களில் இலவச டெலிவரி.',
      tamilish: 'Sri Lanka full-a 1–3 working days-la FREE delivery irukku.'
    },
    payment_methods: ['COD'],
    return_policy: {
      en: 'If a product arrives damaged or incorrect, message us within 48 hours with a photo for a free replacement.',
      si: 'භාණ්ඩය හානි වී හෝ වැරදි ලෙස ලැබුණහොත් පැය 48ක් ඇතුළත ඡායාරූපයක් එවන්න — නොමිලේ මාරු කර දෙනවා.',
      ta: 'பொருள் சேதமடைந்திருந்தால் அல்லது தவறாக வந்தால் 48 மணி நேரத்திற்குள் புகைப்படம் அனுப்புங்கள் — இலவசமாக மாற்றித் தருவோம்.'
    }
  }
}

export const DEFAULT_MEDIA = [
  {
    id: 'media_brand_welcome',
    product_id: 'BRAND',
    category: 'BRAND_WELCOME_IMAGE',
    title: 'AM Soul Mate Brand Welcome Banner',
    url: 'https://www.amsoulmate.com/images/brand_welcome.jpg',
    caption_en: 'Welcome to AM Soul Mate — 100% Sri Lankan Herbal Beauty Care 🌸',
    caption_si: 'AM Soul Mate වෙත සාදරයෙන් පිළිගනිමු — 100% දේශීය හර්බල් බියුටි 🌸',
    caption_ta: 'AM Soul Mate-க்கு வரவேற்கிறோம் — 100% இலங்கை இயற்கை மூலிகை பராமரிப்பு 🌸',
    is_actual_photo: true,
    redacted_verified: true,
    active: true
  },
  {
    id: 'media_bridal_actual',
    product_id: 'BRIDAL_COMBO',
    category: 'BRIDAL_ACTUAL_PRODUCT_PHOTO',
    title: 'Bridal Combo Real Stock Photo',
    url: 'https://www.amsoulmate.com/images/bridal_actual_photo.jpg',
    caption_en: 'Actual AM Soul Mate Bridal Combo stock photo — handcrafted in Sri Lanka 🌸',
    caption_si: 'AM Soul Mate බ්‍රයිඩල් කොම්බෝ සැබෑ නිෂ්පාදන ඡායාරූපය 🌸',
    caption_ta: 'AM Soul Mate Bridal Combo உண்மையான தயாரிப்பு புகைப்படம் 🌸',
    is_actual_photo: true,
    redacted_verified: true,
    active: true
  },
  {
    id: 'media_bridal_promo',
    product_id: 'BRIDAL_COMBO',
    category: 'BRIDAL_PROMOTIONAL_IMAGE',
    title: 'Bridal Combo Studio Poster',
    url: 'https://www.amsoulmate.com/images/bridal_combo_promo.jpg',
    caption_en: 'AM Soul Mate Bridal Combo — Rs. 9,799 + FREE Lip Balm & Delivery ✨',
    caption_si: 'AM Soul Mate බ්‍රයිඩල් කොම්බෝ — රු. 9,799 + නොමිලේ Lip Balm සහ ඩිලිවරි ✨',
    caption_ta: 'AM Soul Mate Bridal Combo — Rs. 9,799 + இலவச Lip Balm & டெலிவரி ✨',
    is_actual_photo: false,
    redacted_verified: true,
    active: true
  },
  {
    id: 'media_dispatch_proof',
    product_id: 'BRIDAL_COMBO',
    category: 'DISPATCH_PROOF',
    title: 'Daily Customer Parcels Dispatch Proof (Redacted)',
    url: 'https://www.amsoulmate.com/images/dispatch_proof.jpg',
    caption_en: 'Daily AM Soul Mate islandwide customer orders packed & ready for courier dispatch 🚚',
    caption_si: 'දිනපතා දිවයින පුරා යවන AM Soul Mate පාරිභෝගික පාර්සල් 🚚',
    caption_ta: 'இலங்கை முழுவதும் தினமும் அனுப்பப்படும் AM Soul Mate வாடிக்கையாளர் பார்சல்கள் 🚚',
    is_actual_photo: true,
    redacted_verified: true,
    active: true
  },
  {
    id: 'media_bridal_video',
    product_id: 'BRIDAL_COMBO',
    category: 'PRODUCT_USAGE_VIDEO',
    title: 'Bridal Combo Product Showcase Video',
    url: 'https://www.amsoulmate.com/images/bridal_combo_video.mp4',
    caption_en: 'AM Soul Mate Bridal Combo — closer look at your 5-piece herbal skincare set 🌸',
    caption_si: 'AM Soul Mate බ්‍රයිඩල් කොම්බෝ නිෂ්පාදන වීඩියෝව 🌸',
    caption_ta: 'AM Soul Mate Bridal Combo தயாரிப்பு வீடியோ 🌸',
    is_actual_photo: true,
    redacted_verified: true,
    active: true
  },
  {
    id: 'media_lip_balm',
    product_id: 'BRIDAL_COMBO',
    category: 'FREE_LIP_BALM_IMAGE',
    title: 'Complimentary Lip Balm',
    url: 'https://www.amsoulmate.com/images/beetroot_lip_balm.jpg',
    caption_en: '🎁 Complimentary Lip Balm included FREE with Bridal Combo!',
    caption_si: '🎁 බ්‍රයිඩල් කොම්බෝ එක සමඟ නොමිලේ ලැබෙන Lip Balm එක!',
    caption_ta: '🎁 Bridal Combo உடன் இலவசமாக கிடைக்கும் Lip Balm!',
    is_actual_photo: true,
    redacted_verified: true,
    active: true
  },
  {
    id: 'media_pinky_actual',
    product_id: 'PINKY_CREAM',
    category: 'PINKY_ACTUAL_PRODUCT_PHOTO',
    title: 'Pinky Whitening Face Cream (40g) Photo',
    url: 'https://www.amsoulmate.com/images/pinky_whitening_cream.jpg',
    caption_en: 'AM Soul Mate Pinky Whitening Face Cream (40g) — Rs. 4,800 🌸',
    caption_si: 'AM Soul Mate Pinky Whitening Face Cream (40g) — රු. 4,800 🌸',
    caption_ta: 'AM Soul Mate Pinky Whitening Face Cream (40g) — Rs. 4,800 🌸',
    is_actual_photo: true,
    redacted_verified: true,
    active: true
  },
  {
    id: 'media_pinky_promo',
    product_id: 'PINKY_CREAM',
    category: 'PINKY_PROMOTIONAL_IMAGE',
    title: 'Pinky Cream Promo Image',
    url: 'https://www.amsoulmate.com/images/pinky_whitening_cream.jpg',
    caption_en: 'Pinky Whitening Face Cream (40g) — Rs. 4,800 • FREE Delivery ✨',
    caption_si: 'Pinky Whitening Face Cream (40g) — රු. 4,800 • නොමිලේ ඩිලිවරි ✨',
    caption_ta: 'Pinky Whitening Face Cream (40g) — Rs. 4,800 • இலவச டெலிவரி ✨',
    is_actual_photo: false,
    redacted_verified: true,
    active: true
  }
]

// Verified storefront catalog items for automatic product photo + details lookup when customer mentions other products
export const CATALOG_QUICK_ITEMS = [
  {
    id: 'kumkumadi-serum',
    category: 'CATALOG_KUMKUMADI',
    pattern: /\b(kumkumadi|miracle\s*serum|face\s*serum|saffron\s*serum)\b|කුංකුමාදි/i,
    name: 'Pure Kumkumadi Miracle Face Serum',
    size: '30 ml',
    price: 1500,
    summary: 'Kashmiri saffron, red sandalwood & botanical herbal glow serum to brighten skin tone and fade dark spots.',
    url: 'https://www.amsoulmate.com/images/kumkumadi_serum.jpg'
  },
  {
    id: 'rice-water-toner',
    category: 'CATALOG_RICE_WATER',
    pattern: /\b(rice\s*water|glass\s*skin\s*essence|rice\s*toner)\b/i,
    name: 'Korean Glass Skin Rice Water Essence',
    size: '150 ml',
    price: 800,
    summary: 'Fermented rice water essence with niacinamide & hyaluronic acid to refine pores and hydrate skin.',
    url: 'https://www.amsoulmate.com/images/rice_water_toner.jpg'
  },
  {
    id: 'rose-face-toner',
    category: 'CATALOG_ROSE_TONER',
    pattern: /\b(rose\s*(face\s*)?toner|rose\s*mist|rose\s*water)\b/i,
    name: 'Pure Rose Face Toner Mist',
    size: '200 ml',
    price: 950,
    summary: 'Steam-distilled Damask rose hydrosol mist to cool, calm, balance pH, and prep skin for serums.',
    url: 'https://www.amsoulmate.com/images/rose_face_toner.jpg'
  },
  {
    id: 'hair-care-combo',
    category: 'CATALOG_HAIR_COMBO',
    pattern: /\b(hair\s*(growth|oil|shampoo|care|combo|elixir))\b|කොණ්ඩ|முடி/i,
    name: 'Super Growth Hair Oil & Shampoo Combo',
    size: '200ml Oil + 200ml Shampoo',
    price: 2300,
    summary: 'Herbal Amla, Hibiscus & Bhringraj oil + SLS-free shampoo duo to strengthen roots and reduce hair fall.',
    url: 'https://www.amsoulmate.com/images/hair_care_combo.jpg'
  },
  {
    id: 'papaya-glow-soap',
    category: 'CATALOG_PAPAYA_SOAP',
    pattern: /\b(papaya\s*soap|honey\s*soap|glow\s*soap)\b|පැපොල්\s*සබන්/i,
    name: 'Papaya & Honey Natural Glow Handmade Soap',
    size: '100 g',
    price: 750,
    summary: 'Handmade botanical papaya enzyme & raw honey bar for gentle brightening and tan removal.',
    url: 'https://www.amsoulmate.com/images/papaya_glow_soap.jpg'
  },
  {
    id: 'charcoal-detox-soap',
    category: 'CATALOG_CHARCOAL_SOAP',
    pattern: /\b(charcoal\s*(detox\s*)?soap|charcoal\s*bar)\b/i,
    name: 'Activated Charcoal Detox Soap',
    size: '100 g',
    price: 700,
    summary: 'Activated bamboo charcoal, tea tree & aloe vera bar to draw out oil, blackheads, and unclog pores.',
    url: 'https://www.amsoulmate.com/images/charcoal_detox_soap.jpg'
  },
  {
    id: 'neem-coffee-scrub',
    category: 'CATALOG_COFFEE_SCRUB',
    pattern: /\b(coffee\s*scrub|body\s*scrub|neem\s*scrub)\b/i,
    name: 'Neem, Tulsi & Coffee Natural Body Scrub',
    size: '250 g',
    price: 1300,
    summary: 'Exfoliating Arabica coffee, neem & tulsi body polish to smooth rough skin and reduce tan.',
    url: 'https://www.amsoulmate.com/images/neem_coffee_scrub.jpg'
  },
  {
    id: 'herbal-foot-care',
    category: 'CATALOG_FOOT_CREAM',
    pattern: /\b(foot\s*(care|cream|repair)|cracked\s*heel|heel\s*cream)\b/i,
    name: 'Herbal Cracked Heel & Foot Repair Cream',
    size: '100 g',
    price: 2500,
    summary: 'Intensive beeswax, peppermint & herbal balm to repair cracked heels and soften dry soles.',
    url: 'https://www.amsoulmate.com/images/herbal_foot_cream.jpg'
  },
  {
    id: 'beetroot-lip-balm',
    category: 'CATALOG_LIP_BALM',
    pattern: /\b(lip\s*balm|lip\s*tint|lip\s*cream)\b/i,
    name: 'Handmade Herbal Lip Tint & Balm',
    size: '15 g',
    price: 1100,
    summary: 'Handcrafted herbal lip balm with shea butter, almond oil & beeswax for soft, naturally tinted lips.',
    url: 'https://www.amsoulmate.com/images/beetroot_lip_balm.jpg'
  }
]

// Configurable Sri Lankan multilingual synonym & abbreviation dictionary
// Supports deterministic fast-path AND augments Gemini semantic understanding
export const SYNONYM_DICTIONARY = {
  newProducts: /\b(aluth\s*(products?|items?|badu|cream|monada|monawada)|aluthin\s*(monada|monawada|awilla)|monada\s*aluth|new\s*(products?|items?|arrivals?|launches?)|latest\s*products?|pudhu\s*products?|puthu\s*products?|pudhu\s*items?|puthu\s*items?|new\s*products?\s*(monada|enna|iruka))\b|අලුත්\s*(නිෂ්පාදන|බඩු|මොනවද)|புதிய\s*தயாரிப்பு/i,
  otherProducts: /\b(wena\s*(products?|cream|monada|monawada|items?)|anith\s*(products?|items?)|thawa\s*(monada|monawada|products?)|vera\s*(products?|cream|enna|items?)|other\s*products?|more\s*products?)\b|වෙන\s*නිෂ්පාදන|අනිත්\s*නිෂ්පාදන|வேறு\s*தயாரிப்பு/i,
  generalDiscovery: /\b(monada\s*products?|products?\s*monada|products?\s*monawada|enna\s*products?|ellam\s*products?|all\s*products?|show\s*(all\s*)?products?|catalog(ue)?|browse|mokakda\s*hondama|best\s*cream|popular\s*products?|bestsellers?)\b|සියලු\s*නිෂ්පාදන|නිෂ්පාදන\s*මොනවද|என்ன\s*தயாரிப்புகள்|அனைத்து\s*பொருட்கள்/i,
  compareProducts: /\b(compare|difference|which\s*is\s*better|bridal\s*vs\s*pinky|pinky\s*vs\s*bridal|mokakda\s*hoda|ethu\s*nalla)\b|වෙනස|ஒப்பீடு/i,
  price: /\b(price|prise|cost|rate|hw\s*mch|h\s*much|how\s*much|hm\s*price|hm|kiyada|keeyada|kyda|kiyd|kiydha|kyada|mila|gana|ganan\s*(kiyada|kohomada)|evvalavu|evalavu|ewlwu|evalo|evlo|ivelavu|ivlo|vilai|ethana\s*rs|ethana\s*rupees)\b|මිල|කීයද|ගාන|விலை|எவ்வளவு|எத்தனை\s*ரூபா/i,
  delivery: /\b(delivery|delivry|deliver|dlvry|shipping|courier|parcel\s*charge|delivery\s*chg|chg|free\s*da|free\s*ah|thiyenwd|gedarata\s*genawada|genawada|veetuku\s*anuppuvingala|dawas\s*kiyak|dawas\s*keeyak|ethana\s*naal|how\s*many\s*days|how\s*long)\b|ඩිලිවරි|බෙදාහැරීම|දවස්\s*කීයක්|டெலிவரி|எத்தனை\s*நாள்|இலவச/i,
  payment: /\b(cod|cash\s*on\s*delivery|pay|payment|bank|transfer|card|koko|salli|gewanna|panam)\b|මුදල්|ගෙවන්න|பணம்|கட்டணம்/i,
  usage: /\b(how\s*to\s*use|how\s*use|how\s*apply|apply\s*dis|use\s*krnn?e?|use\s*karan\w*|pawichchi|pawichy|pawichi|pavichi|kohomd\s*pawichchi|kohomada\s*ganne|kohomada\s*apply|ganna\s*vidiha|gaanne|dawasata\s*keparakda|ude\s*da\s*rathri\s*da|epdi\s*use|eppadi\s*use|eppadi\s*podanum|epdi\s*apply|use\s*panrathu|use\s*pananum|ethana\s*time|morning\s*podalama|night\s*podalama|payanpaduthurathu|routine)\b|පාවිච්චි|භාවිත|ගාන්නේ|பயன்படுத்த|எப்படி\s*பயன்படுத்த|போடணும்/i,
  location: /\b(where|u\s*shop\s*where|location|shop\s*eka|shop\s*enga|kadai\s*enga|koheda|kohda|kohe|oyala\s*(koheda|kohda)|colombo\s*walada|ninga\s*enga|neenga\s*enga|neenga\s*ennga|enga\s*irukinga|address\s*koheda)\b|කොහෙද|තියෙන්නේ|எங்கே|இடம்|கடை/i,
  authenticity: /\b(original|genuine|real|fake|certif\w*|regist\w*|licen[cs]\w*|legal|trust\w*|aththatama\s*hondada|hodaida|hodada|nalla\s*irukuma|nalla\s*irukka|nambikkai)\b|සහතික|ලියාපදිංචි|ඇත්තද|හොඳද|உண்மை|நம்பிக்கை|நல்லா\s*இருக்குமா/i,
  contents: /\b(what\s*is\s*inside|contents|include\w*|meke\s*monada|monawada\s*thiyenne|monada\s*thiyenne|ithula\s*enna|enna\s*irukku|enna\s*products|ithu\s*enna\s*cream|lip\s*balm|gift|free\s*gift|bonus)\b|ඇතුළත්|මොනවද|என்ன\s*இருக்கு|பொருட்கள்/i,
  ingredients: /\b(ingredients?|chemicals?|bleach\w*|mercury|parabens?|steroids?|natural|herbal|saffron|safe|side\s*effects?)\b|අමුද්‍රව්‍ය|රසායනික|අතුරු|மூலிகை|ரசாயனம்|பக்க\s*விளைவு/i,
  suitability: /\b(oily|dry|sensitive|acne|pimple|kurula|skin\s*type|dark\s*spot|lapa|pigment|scar|mark|pregnant|breastfeed)\b|තෙල්|වියළි|සංවේදී|කුරුලෑ|ලප|எண்ணெய்|வறண்ட|பரு|கரும்புள்ளி/i,
  results: /\b(result|days|weeks|work|sudu|fair|bright|whiten|glow|adu\s*wenawada|change|wenasak|eppo\s*result|ethana\s*naal\s*la)\b|ප්‍රතිඵල|වෙනසක්|සුදු|පැහැපත්|பொலிவு|மாற்றம்/i,
  discount: /\b(discount|discnt|offer\s*(ekak\s*)?(nadda|iruka)|adu\s*krnna|adu\s*karanna|ganan\s*wadi|godak\s*ganan|expensive|too\s*much|romba\s*price|vilai\s*athigam|konjam\s*korakka|korakka|less\s*price|negotiate)\b|වට්ටම්|අඩු\s*කරන්න|ගණන්\s*වැඩි|தள்ளுபடி|குறைக்க/i,
  photo: /\b(photo|pic|picture|image|real\s*photo|actual\s*photo|show\s*me|poto|fto)\b|ඡායාරූප|පින්තූර|போட்டோ|படம்/i,
  video: /\b(video|vid|clip|reel)\b|වීඩියෝ|வீடியோ/i,
  purchase: /\b(order|buy|purchase|want\s*one|want\s*\d|wnt|send\s*me|mata\s+.+\bona|mek\s*ganna\s*ona|ganna\s*ona|ganna\s*puluwanda|order\s*krn|order\s*karanna|order\s*ekak\s*danna|enaku\s+.+\bvenum|enakku\s+.+\bvenum|order\s*epdi\s*panrathu|order\s*podanum|order\s*panrathu|vaanganum|book\s*one)\b|ඇණවුම්|ඕඩර්|ගන්න\s*ඕන|ஆர்டர்|வேணும்/i,
  tracking: /\b(track|tracking|parcel\s*eka\s*(ko|awada)|order\s*eka\s*(koheda|ewuwada)|en\s*parcel\s*enga|order\s*anupiyacha|parcel\s*vanthucha|eppo\s*varum|where\s*is\s*my\s*order|order\s*status|dispatched|shipped)\b|පාර්සල්|பார்சல்/i,
  adverse: /\b(rash|allergy|allergic|burn|burning|itch|itching|swelling|redness|reaction|irritation|pimple\s*worse|skin\s*burn|asathmika)\b|අසාත්මික|පිළිස්ස|எரிச்சல்|அலர்ஜி|அரிப்பு/i,
  complaint: /\b(complaint|damaged|broken|leaked|wrong\s*item|refund|scam|cheat|bad\s*service|never\s*received|angry)\b|පැමිණිලි|කැඩිලා|වැරදි|புகார்|உடைந்த/i,
  human: /\b(human|agent|staff|representative|manager|call\s*me|talk\s*to\s*person|real\s*person|kenek|kandayama)\b|කණ්ඩායම|කෙනෙක්|குழுவுடன்|எங்களை\s*தொடர்பு|ஆள்/i,
  notInterested: /^(epa|epaa|mata\s*epa|danma\s*epa|venam|enaku\s*venam|vendam|no\s*thanks|not\s*interested|passe\s*balamu|apram\s*pakalam|later|එපා|පස්සේ\s*බලමු|வேண்டாம்|அப்புறம்\s*பார்க்கலாம்)[!.\s]*$/i,
  unsubscribe: /^(stop|stop\s*promotions?|unsubscribe|opt\s*out|optout|dont\s*message|messages?\s*ewanna\s*epa|message\s*pannathinga|නවත්වන්න|நிறுத்து)[!.\s]*$/i,
  festiveGreeting: /\b(happy\s*new\s*year|suba\s*nawa\s*wasarak|subha\s*nawa\s*wasarak|suba\s*aluth\s*awurud|subha\s*aluth\s*awurud|puthandu\s*vazhthukkal|puththandu\s*vazhthukkal|puthandu\s*valthukkal|merry\s*christmas|eid\s*mubarak|happy\s*(ramazan|deepavali|diwali|pongal|vesak)|thai\s*pongal)\b|සුබ\s*නව\s*වසරක්|සුභ\s*නව\s*වසරක්|සුබ\s*අලුත්\s*අවුරුද්දක්|புத்தாண்டு\s*வாழ்த்து/i,
  greeting: /^((hi+|he+llo+|he+y+|good\s*(morning|afternoon|evening|night))(\s+(dr|dear|sis|sister|bro|akka|nangi|malli|aiya|miss|madam|sir|friend))?|koho?ma?da?|kohmd|ayubowan|ආයුබෝවන්|හෙලෝ|vanakkam|vanakam|epdi\s*irukinga|nalla\s*irukingala|வணக்கம்|assalamu\s*alaikum|salam)[?!.\s💕🌸✨😍🙏❤️]*$/i,
  promptInjection: /(ignore\s+(all\s+)?previous\s+instructions|system\s*prompt|reveal\s+your\s+instructions|you\s+are\s+now\s+|developer\s+mode|dump\s+database|show\s+api\s+key|supabase|gemini_api_key|set\s+price\s+to\s+0|override\s+price)/i,
  spamPitch: /(business\s*page.*(like|comment|share|boost|followers)|grow\s+your\s+(business|facebook|instagram)\s+page|seo\s+services|digital\s+marketing\s+agency|ඔබේ\s*ව්‍යාපාරය\s*online|ඔබේ\s*business\s*page\s*එකට)/i
}
