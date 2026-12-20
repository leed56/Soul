-- AM Soul Mate — Backward-Compatible Upgrade Migration
-- Dedicated Supabase Project: ttzvwumhtelbmpbnvkae
-- Protects all existing soulmate_wa_chats, soulmate_wa_messages, and soulmate_wa_orders rows.

-- 1. Extend soulmate_wa_chats with persistent language profile, attribution, draft order & consent
ALTER TABLE public.soulmate_wa_chats
  ADD COLUMN IF NOT EXISTS detected_language text NOT NULL DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS preferred_language text,
  ADD COLUMN IF NOT EXISTS preferred_script text NOT NULL DEFAULT 'latin',
  ADD COLUMN IF NOT EXISTS language_confidence numeric(4,2) NOT NULL DEFAULT 0.50,
  ADD COLUMN IF NOT EXISTS communication_style text NOT NULL DEFAULT 'standard',
  ADD COLUMN IF NOT EXISTS active_product_id text,
  ADD COLUMN IF NOT EXISTS active_campaign_id text,
  ADD COLUMN IF NOT EXISTS initial_ad_id text,
  ADD COLUMN IF NOT EXISTS latest_ad_id text,
  ADD COLUMN IF NOT EXISTS ctwa_clid text,
  ADD COLUMN IF NOT EXISTS sales_stage text NOT NULL DEFAULT 'NEW_LEAD',
  ADD COLUMN IF NOT EXISTS conversation_summary text,
  ADD COLUMN IF NOT EXISTS draft_order jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS sent_media_categories jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS consent_marketing boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS opted_out boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_incoming_at timestamptz,
  ADD COLUMN IF NOT EXISTS assigned_rep text,
  ADD COLUMN IF NOT EXISTS handover_reason text;

CREATE INDEX IF NOT EXISTS idx_soulmate_wa_chats_sales_stage ON public.soulmate_wa_chats (sales_stage);
CREATE INDEX IF NOT EXISTS idx_soulmate_wa_chats_product ON public.soulmate_wa_chats (active_product_id);
CREATE INDEX IF NOT EXISTS idx_soulmate_wa_chats_last_in ON public.soulmate_wa_chats (last_incoming_at DESC);

-- 2. Extend soulmate_wa_messages with delivery status, intent & media tracking
ALTER TABLE public.soulmate_wa_messages
  ADD COLUMN IF NOT EXISTS media_category text,
  ADD COLUMN IF NOT EXISTS delivery_status text NOT NULL DEFAULT 'sent',
  ADD COLUMN IF NOT EXISTS intent text,
  ADD COLUMN IF NOT EXISTS ai_used boolean NOT NULL DEFAULT false;

-- 3. Extend soulmate_wa_orders with structured line-item totals, attribution & idempotency
ALTER TABLE public.soulmate_wa_orders
  ADD COLUMN IF NOT EXISTS order_ref text,
  ADD COLUMN IF NOT EXISTS product_id text,
  ADD COLUMN IF NOT EXISTS campaign_id text,
  ADD COLUMN IF NOT EXISTS quantity integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS unit_price integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS subtotal integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_amount integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS delivery_charge integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS complimentary_gift text,
  ADD COLUMN IF NOT EXISTS total_amount integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS customer_name text,
  ADD COLUMN IF NOT EXISTS alt_phone text,
  ADD COLUMN IF NOT EXISTS delivery_address text,
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS district text,
  ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT 'COD',
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS attribution_ad_id text,
  ADD COLUMN IF NOT EXISTS ctwa_clid text,
  ADD COLUMN IF NOT EXISTS idempotency_key text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Expand order status CHECK constraint safely for full order lifecycle
ALTER TABLE public.soulmate_wa_orders DROP CONSTRAINT IF EXISTS soulmate_wa_orders_status_check;
ALTER TABLE public.soulmate_wa_orders
  ADD CONSTRAINT soulmate_wa_orders_status_check
  CHECK (status IN ('new', 'pending_confirmation', 'confirmed', 'packing', 'dispatched', 'delivered', 'cancelled', 'returned'));

CREATE UNIQUE INDEX IF NOT EXISTS idx_soulmate_wa_orders_idempotency
  ON public.soulmate_wa_orders (idempotency_key)
  WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_soulmate_wa_orders_phone ON public.soulmate_wa_orders (phone, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_soulmate_wa_orders_status ON public.soulmate_wa_orders (status);

-- 4. Database-driven Campaign Management
CREATE TABLE IF NOT EXISTS public.soulmate_wa_campaigns (
  id text PRIMARY KEY,
  name text NOT NULL,
  product_id text NOT NULL,
  ad_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  selling_price integer NOT NULL,
  delivery_charge integer NOT NULL DEFAULT 0,
  free_delivery boolean NOT NULL DEFAULT true,
  complimentary_gift text,
  in_stock boolean NOT NULL DEFAULT true,
  cod_enabled boolean NOT NULL DEFAULT true,
  welcome_messages jsonb NOT NULL DEFAULT '{}'::jsonb,
  media_url text,
  video_url text,
  active boolean NOT NULL DEFAULT true,
  ai_enabled boolean NOT NULL DEFAULT true,
  starts_at timestamptz,
  ends_at timestamptz,
  ad_spend_lkr numeric(12,2) NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Administrator-Controlled Multilingual Product Knowledge Base
CREATE TABLE IF NOT EXISTS public.soulmate_wa_knowledge (
  product_id text PRIMARY KEY,
  names jsonb NOT NULL DEFAULT '{}'::jsonb,
  size_info text,
  contents jsonb NOT NULL DEFAULT '[]'::jsonb,
  descriptions jsonb NOT NULL DEFAULT '{}'::jsonb,
  ingredients text,
  usage_instructions jsonb NOT NULL DEFAULT '{}'::jsonb,
  warnings jsonb NOT NULL DEFAULT '{}'::jsonb,
  storage_info text,
  expiry_info text,
  verified_claims jsonb NOT NULL DEFAULT '[]'::jsonb,
  faqs jsonb NOT NULL DEFAULT '[]'::jsonb,
  reviews jsonb NOT NULL DEFAULT '[]'::jsonb,
  delivery_info jsonb NOT NULL DEFAULT '{}'::jsonb,
  payment_methods jsonb NOT NULL DEFAULT '["COD"]'::jsonb,
  return_policy jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Categorized Media Library (original business photos & privacy-checked proof)
CREATE TABLE IF NOT EXISTS public.soulmate_wa_media (
  id text PRIMARY KEY,
  product_id text NOT NULL,
  category text NOT NULL,
  title text NOT NULL,
  url text NOT NULL,
  caption_en text,
  caption_si text,
  caption_ta text,
  is_actual_photo boolean NOT NULL DEFAULT false,
  redacted_verified boolean NOT NULL DEFAULT true,
  active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_soulmate_wa_media_cat ON public.soulmate_wa_media (product_id, category) WHERE active = true;

-- 7. Automated Follow-up Scheduler
CREATE TABLE IF NOT EXISTS public.soulmate_wa_followups (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  phone text NOT NULL REFERENCES public.soulmate_wa_chats(phone) ON DELETE CASCADE,
  campaign_id text,
  product_id text,
  step_type text NOT NULL,
  scheduled_for timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'cancelled', 'failed', 'skipped')),
  lang text NOT NULL DEFAULT 'en',
  template_name text,
  cancel_reason text,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_soulmate_wa_followups_due ON public.soulmate_wa_followups (status, scheduled_for) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_soulmate_wa_followups_phone ON public.soulmate_wa_followups (phone, status);

-- 8. Automation & Business Settings
CREATE TABLE IF NOT EXISTS public.soulmate_wa_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 9. Analytics & Usage Events (Leads, Intents, AI/WA API usage, Handovers, Conversions)
CREATE TABLE IF NOT EXISTS public.soulmate_wa_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  phone text,
  event_type text NOT NULL,
  product_id text,
  campaign_id text,
  ad_id text,
  lang text,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_soulmate_wa_events_type_time ON public.soulmate_wa_events (event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_soulmate_wa_events_campaign ON public.soulmate_wa_events (campaign_id, created_at DESC);

-- Enable Row Level Security on all new tables (service_role bypasses RLS; public anon has zero access)
ALTER TABLE public.soulmate_wa_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.soulmate_wa_knowledge ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.soulmate_wa_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.soulmate_wa_followups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.soulmate_wa_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.soulmate_wa_events ENABLE ROW LEVEL SECURITY;

-- Seed default Campaigns (idempotent: ON CONFLICT DO NOTHING preserves admin edits)
INSERT INTO public.soulmate_wa_campaigns (
  id, name, product_id, ad_ids, selling_price, delivery_charge, free_delivery,
  complimentary_gift, in_stock, cod_enabled, media_url, active, ai_enabled
) VALUES
(
  'CAMP_BRIDAL_COMBO',
  'Bridal Combo — LKR 9,799',
  'BRIDAL_COMBO',
  '["120251006492840585","120251006492950585","120251006339970585"]'::jsonb,
  9799, 0, true, 'Beetroot & Rose Lip Balm', true, true,
  'https://www.amsoulmate.com/images/kumkumadi_serum.jpg', true, true
),
(
  'CAMP_PINKY_CREAM',
  'Pinky Whitening Face Cream — LKR 4,800',
  'PINKY_CREAM',
  '["120251050952580585","120251050167620585","120251050167820585","120251050168080585"]'::jsonb,
  4800, 0, true, NULL, true, true,
  'https://www.amsoulmate.com/images/pinky_whitening_cream.jpg', true, true
)
ON CONFLICT (id) DO NOTHING;

-- Seed default verified Knowledge Base (zero unverified/medical claims)
INSERT INTO public.soulmate_wa_knowledge (
  product_id, names, size_info, contents, descriptions, ingredients,
  usage_instructions, warnings, storage_info, expiry_info, verified_claims, delivery_info, payment_methods, return_policy
) VALUES
(
  'BRIDAL_COMBO',
  '{"en":"AM Soul Mate Bridal Combo","si":"AM Soul Mate බ්‍රයිඩල් කොම්බෝ පැක් එක","ta":"AM Soul Mate பிரைடல் காம்போ (Bridal Combo)"}'::jsonb,
  '5 Full-Size Skincare Products + Complimentary Beetroot & Rose Lip Balm',
  '["Rice Water Face Wash","Rose Face Toner","Kumkumadi Thailam Face Serum","Butterfly Pea Glass Skin Gel","Pinky Whitening Face Cream (40g)","Complimentary Beetroot & Rose Lip Balm"]'::jsonb,
  '{"en":"Complete 5-step herbal skincare collection handcrafted in Sri Lanka to cleanse, hydrate, nourish, and support a natural radiant glow before your special day.","si":"ඔබේ විශේෂ දිනය වෙනුවෙන්ම ශ්‍රී ලංකාවේ හර්බල් අමුද්‍රව්‍ය වලින් සාදා ඇති Full-Size නිෂ්පාදන 5ක සම්පූර්ණ සම සත්කාර පැක් එකකි.","ta":"உங்கள் விசேட நாளுக்காக இலங்கையில் இயற்கை மூலிகைகளால் தயாரிக்கப்பட்ட 5 முழு அளவு சரும பராமரிப்புத் தொகுப்பு."}'::jsonb,
  'Rice Water extract, Damask Rose Hydrosol, Kashmiri Saffron (Kumkumadi), Butterfly Pea extract, Lotus Petal extract, Rose Hip Oil, Vitamin E, Shea Butter, Beetroot extract.',
  '{"en":"Morning: Cleanse with Rice Water Face Wash → Spritz Rose Face Toner → Apply Butterfly Pea Glass Skin Gel.\nNight: Cleanse → Rose Face Toner → Massage 2–3 drops of Kumkumadi Thailam Serum → Finish with Pinky Whitening Face Cream. Apply Lip Balm anytime.","si":"උදේට: Rice Water Face Wash වලින් මුහුණ සෝදා → Rose Face Toner ගල්වා → Butterfly Pea Gel ගල්වන්න.\nරෑට: මුහුණ සෝදා → Rose Toner → Kumkumadi Serum බින්දු 2–3ක් → Pinky Face Cream ගල්වන්න. Lip Balm ඕනෑම වෙලාවක භාවිත කරන්න.","ta":"காலை: Rice Water Face Wash கொண்டு கழுவி → Rose Face Toner → Butterfly Pea Gel தடவவும்.\nஇரவு: முகம் கழுவி → Rose Toner → 2–3 துளி Kumkumadi Serum → Pinky Face Cream தடவவும். Lip Balm எப்போது வேண்டுமானாலும் பயன்படுத்தலாம்."}'::jsonb,
  '{"en":"For external cosmetic use only. Always do a small patch test before first use, especially if you have sensitive skin. Discontinue use and consult a doctor if irritation occurs.","si":"බාහිර භාවිතයට පමණයි. සංවේදී සමක් ඇත්නම් පළමුව සුළු ප්‍රමාණයක් අත්හදා බලන්න (patch test). කිසියම් අසාත්මිකතාවයක් ඇති වුවහොත් භාවිතය නවතා වෛද්‍ය උපදෙස් ලබාගන්න.","ta":"வெளிப்புற அழகுப் பயன்பாட்டிற்கு மட்டுமே. உணர்திறன் சருமம் என்றால் முதலில் சிறிதளவு பரிசோதித்துப் பார்க்கவும் (patch test). எரிச்சல் ஏற்பட்டால் பயன்படுத்துவதை நிறுத்தி மருத்துவ ஆலோசனை பெறவும்."}'::jsonb,
  'Store in a cool, dry place away from direct sunlight. Close caps tightly after use.',
  'Best used within 12 months from manufacturing date printed on the jar.',
  '["100% Sri Lankan herbal cosmetic formulation","No harsh bleaching chemicals or mercury added","Supports softer, hydrated, naturally brighter-looking skin with regular daily care"]'::jsonb,
  '{"en":"FREE islandwide delivery across Sri Lanka within 1–3 working days.","si":"දිවයින පුරා ඕනෑම ප්‍රදේශයකට වැඩ කරන දින 1–3 කින් නොමිලේ ඩිලිවරි.","ta":"இலங்கை முழுவதும் 1–3 வேலை நாட்களில் இலவச டெலிவரி."}'::jsonb,
  '["COD"]'::jsonb,
  '{"en":"If a product arrives damaged or incorrect, notify us within 48 hours with a photo for a free replacement.","si":"භාණ්ඩය හානි වී හෝ වැරදි ලෙස ලැබුණහොත් පැය 48ක් ඇතුළත ඡායාරූපයක් සමඟ දැනුම් දෙන්න — නොමිලේ මාරු කර දෙනු ලැබේ.","ta":"பொருள் சேதமடைந்திருந்தால் அல்லது தவறாக வந்தால் 48 மணி நேரத்திற்குள் புகைப்படத்துடன் தெரியப்படுத்தவும் — இலவசமாக மாற்றித் தருவோம்."}'::jsonb
),
(
  'PINKY_CREAM',
  '{"en":"Master Whitening Pinky Face Cream","si":"Master Whitening Pinky Face Cream","ta":"Master Whitening Pinky Face Cream"}'::jsonb,
  '40g Full-Size Jar',
  '["Master Whitening Pinky Face Cream (40g jar)"]'::jsonb,
  '{"en":"Velvety Sri Lankan herbal face cream (40g) formulated with Kashmiri Saffron, Lotus Petal Extract, Rose Hip Oil & Vitamin E to nourish skin, help reduce dullness & dark spots, and support a soft natural rosy glow.","si":"කුංකුම (Saffron), නෙළුම් සාරය, Rose Hip Oil සහ Vitamin E අඩංගු ශ්‍රී ලාංකික හර්බල් ක්‍රීම් (40g) එකකි. අඳුරු ලප අඩු කරගැනීමට සහ ස්වාභාවික රෝස පැහැති දීප්තිමත් පෙනුමක් ලබාගැනීමට උපකාරී වේ.","ta":"குங்குமப்பூ (Saffron), தாமரை சாறு, Rose Hip Oil & Vitamin E நிறைந்த இலங்கை மூலிகை கிரீம் (40g). கரும்புள்ளிகளைக் குறைத்து இயற்கையான மென்மையான ரோஸ் பொலிவைப் பெற உதவுகிறது."}'::jsonb,
  'Lotus Petal Extract, Kashmiri Saffron (Kumkuma), Rose Hip Oil, Herbal Kojic Complex, Vitamin E, Shea Butter.',
  '{"en":"Wash and gently pat your face dry. Apply small dots across forehead, cheeks, and neck, then massage gently upward until absorbed. Use daily at night (or in the morning followed by sunscreen).","si":"මුහුණ පිරිසිදුව සෝදා තෙත මාත්තු කරන්න. ක්‍රීම් සුළු ප්‍රමාණයක් නළල, කම්මුල් සහ බෙල්ලේ තවරා මෘදුව උඩු අතට සම්බාහනය කරන්න. දිනපතා රාත්‍රියේ (හෝ උදේට sunscreen සමඟ) භාවිත කරන්න.","ta":"முகத்தை சுத்தமாகக் கழுவி மெதுவாகத் துடைக்கவும். சிறிதளவு கிரீமை நெற்றி, கன்னங்கள் மற்றும் கழுத்தில் தடவி மென்மையாக மேல்நோக்கி மசாஜ் செய்யவும். தினமும் இரவில் (அல்லது காலையில் sunscreen உடன்) பயன்படுத்தவும்."}'::jsonb,
  '{"en":"For external cosmetic use only. Do a patch test before first use if you have sensitive skin. Stop use and consult a doctor if irritation occurs.","si":"බාහිර භාවිතයට පමණයි. සංවේදී සමක් නම් පළමුව සුළු ප්‍රමාණයක් අත්හදා බලන්න. අසාත්මිකතාවයක් ඇති වුවහොත් භාවිතය නවතා වෛද්‍ය උපදෙස් ගන්න.","ta":"வெளிப்புறப் பயன்பாட்டிற்கு மட்டுமே. உணர்திறன் சருமம் என்றால் முதலில் சிறிதளவு பரிசோதித்துப் பார்க்கவும். எரிச்சல் ஏற்பட்டால் நிறுத்தி மருத்துவ ஆலோசனை பெறவும்."}'::jsonb,
  'Store in a cool, dry place away from direct sunlight. Keep lid tightly closed.',
  'Best used within 12 months from manufacturing date printed on the jar.',
  '["40g full-size jar crafted with Sri Lankan herbal extracts","No harsh bleaching chemicals or mercury added","Helps soften skin, support even tone, and improve natural radiance with consistent use"]'::jsonb,
  '{"en":"FREE islandwide delivery across Sri Lanka within 1–3 working days.","si":"දිවයින පුරා ඕනෑම ප්‍රදේශයකට වැඩ කරන දින 1–3 කින් නොමිලේ ඩිලිවරි.","ta":"இலங்கை முழுவதும் 1–3 வேலை நாட்களில் இலவச டெலிவரி."}'::jsonb,
  '["COD"]'::jsonb,
  '{"en":"If a product arrives damaged or incorrect, notify us within 48 hours with a photo for a free replacement.","si":"භාණ්ඩය හානි වී හෝ වැරදි ලෙස ලැබුණහොත් පැය 48ක් ඇතුළත ඡායාරූපයක් සමඟ දැනුම් දෙන්න — නොමිලේ මාරු කර දෙනු ලැබේ.","ta":"பொருள் சேதமடைந்திருந்தால் அல்லது தவறாக வந்தால் 48 மணி நேரத்திற்குள் புகைப்படத்துடன் தெரியப்படுத்தவும் — இலவசமாக மாற்றித் தருவோம்."}'::jsonb
)
ON CONFLICT (product_id) DO NOTHING;

-- Seed default Categorized Media Library (original storefront images)
INSERT INTO public.soulmate_wa_media (id, product_id, category, title, url, caption_en, caption_si, caption_ta, is_actual_photo, redacted_verified) VALUES
('media_bridal_actual', 'BRIDAL_COMBO', 'BRIDAL_ACTUAL_PRODUCT_PHOTO', 'Bridal Combo Product Photo', 'https://www.amsoulmate.com/images/kumkumadi_serum.jpg', 'AM Soul Mate Bridal Combo — 100% Sri Lankan Herbal Skincare 🌸', 'AM Soul Mate බ්‍රයිඩල් කොම්බෝ පැක් එක 🌸', 'AM Soul Mate Bridal Combo தொகுப்பு 🌸', true, true),
('media_bridal_promo', 'BRIDAL_COMBO', 'BRIDAL_PROMOTIONAL_IMAGE', 'Bridal Combo Promo Image', 'https://www.amsoulmate.com/images/rice_water_toner.jpg', 'AM Soul Mate Bridal Combo — Rs. 9,799 + FREE Lip Balm & Delivery ✨', 'AM Soul Mate බ්‍රයිඩල් කොම්බෝ — රු. 9,799 + නොමිලේ Lip Balm සහ ඩිලිවරි ✨', 'AM Soul Mate Bridal Combo — Rs. 9,799 + இலவச Lip Balm & டெலிவரி ✨', false, true),
('media_lip_balm', 'BRIDAL_COMBO', 'FREE_LIP_BALM_IMAGE', 'Complimentary Beetroot & Rose Lip Balm', 'https://www.amsoulmate.com/images/beetroot_lip_balm.jpg', '🎁 Complimentary Handmade Beetroot & Rose Lip Balm included FREE with Bridal Combo!', '🎁 බ්‍රයිඩල් කොම්බෝ එක සමඟ නොමිලේ ලැබෙන Handmade Beetroot & Rose Lip Balm එක!', '🎁 Bridal Combo உடன் இலவசமாக கிடைக்கும் Beetroot & Rose Lip Balm!', true, true),
('media_pinky_actual', 'PINKY_CREAM', 'PINKY_ACTUAL_PRODUCT_PHOTO', 'Pinky Whitening Face Cream (40g) Photo', 'https://www.amsoulmate.com/images/pinky_whitening_cream.jpg', 'AM Soul Mate Master Whitening Pinky Face Cream (40g) — Rs. 4,800 🌸', 'AM Soul Mate Master Whitening Pinky Face Cream (40g) — රු. 4,800 🌸', 'AM Soul Mate Master Whitening Pinky Face Cream (40g) — Rs. 4,800 🌸', true, true),
('media_pinky_promo', 'PINKY_CREAM', 'PINKY_PROMOTIONAL_IMAGE', 'Pinky Cream Promo Image', 'https://www.amsoulmate.com/images/pinky_whitening_cream.jpg', 'Master Whitening Pinky Face Cream (40g) — Rs. 4,800 • FREE Delivery ✨', 'Master Whitening Pinky Face Cream (40g) — රු. 4,800 • නොමිලේ ඩිලිවරි ✨', 'Master Whitening Pinky Face Cream (40g) — Rs. 4,800 • இலவச டெலிவரி ✨', false, true)
ON CONFLICT (id) DO NOTHING;

-- Seed default Automation Settings
INSERT INTO public.soulmate_wa_settings (key, value) VALUES
('automation', '{
  "ai_enabled": true,
  "business_name": "AM Soul Mate (Pvt) Ltd",
  "business_location": "Addalachenai, Eastern Province, Sri Lanka",
  "website_url": "https://amsoulmate.com",
  "cod_enabled": true,
  "quiet_hours_start": "22:00",
  "quiet_hours_end": "07:30",
  "timezone": "Asia/Colombo",
  "followup_hours": [2, 20, 48],
  "followup_enabled": true,
  "approved_marketing_template": "",
  "send_media_enabled": true,
  "escalate_on_adverse_reaction": true,
  "escalate_on_complaint": true,
  "escalate_on_discount_request": false
}'::jsonb)
ON CONFLICT (key) DO NOTHING;
