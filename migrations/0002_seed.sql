-- ============================================================
--  Base data: cities, categories, plans, default settings
--  (everything here can be edited from the super-admin panel)
-- ============================================================

-- Cities: only Chabahar is active; the rest can be activated from the admin panel.
-- Coordinates are approximate city centres - adjust them in the admin panel if needed.
INSERT INTO cities (slug, name_fa, name_en, summary_fa, summary_en, lat, lng, zoom, is_active, sort_order) VALUES
('chabahar',   'چابهار',   'Chabahar',
 'تنها بندر اقیانوسی ایران؛ سرزمین کوه‌های مریخی، ساحل‌های بی‌پایان و مردمان مهمان‌نواز.',
 'Iran''s only oceanic port - land of the Martian Mountains, endless beaches and hospitable people.',
 25.2919, 60.6430, 12, TRUE, 1),
('konarak',    'کنارک',    'Konarak',    '', '', 25.3600, 60.3990, 13, FALSE, 2),
('zarabad',    'زرآباد',   'Zarabad',    '', '', 25.5960, 59.4230, 13, FALSE, 3),
('lirdaf',     'لیردف',    'Lirdaf',     '', '', 25.4600, 58.9800, 13, FALSE, 4),
('jask',       'جاسک',     'Jask',       '', '', 25.6436, 57.7746, 13, FALSE, 5),
('beris',      'بریس',     'Beris',      '', '', 25.1150, 61.1600, 14, FALSE, 6),
('pasabandar', 'پسابندر',  'Pasabandar', '', '', 25.0680, 61.4170, 14, FALSE, 7),
('gwatr',      'گواتر',    'Gwatr',      '', '', 25.1750, 61.5200, 14, FALSE, 8);

-- Top-level categories
INSERT INTO categories (slug, name_fa, name_en, icon, color, is_business, sort_order) VALUES
('attractions', 'جاذبه‌های گردشگری', 'Attractions',     '🏝️', '#0B6E8C', FALSE, 1),
('restaurants', 'رستوران و کافه',    'Restaurants & Cafes', '🍽️', '#C4552D', TRUE, 2),
('hotels',      'هتل‌ها',             'Hotels',          '🏨', '#0B6E8C', TRUE, 3),
('guesthouses', 'مهمانخانه‌ها',       'Guesthouses',     '🏠', '#C4552D', TRUE, 4),
('ecolodges',   'بوم‌گردی‌ها',        'Eco-lodges',      '🛖', '#8A5A2B', TRUE, 5),
('markets',     'بازارها',            'Markets & Bazaars','🛍️', '#F2B33D', TRUE, 6),
('shops',       'فروشگاه‌ها',         'Shops',           '🏪', '#F2B33D', TRUE, 7),
('tours',       'تور و تفریحات',      'Tours & Activities','🚤', '#0B6E8C', TRUE, 8),
('services',    'خدمات شهری',         'City Services',   '🛠️', '#5B6770', TRUE, 9);

-- Sub-categories
INSERT INTO categories (parent_id, slug, name_fa, name_en, icon, color, is_business, sort_order)
SELECT c.id, v.slug, v.name_fa, v.name_en, v.icon, v.color, v.is_business, v.sort_order
FROM (VALUES
  ('attractions','beaches',      'سواحل',               'Beaches',            '🏖️', '#0B6E8C', FALSE, 1),
  ('attractions','nature',       'طبیعت‌گردی',          'Nature',             '⛰️', '#C4552D', FALSE, 2),
  ('attractions','historical',   'تاریخی',              'Historical',         '🏛️', '#8A5A2B', FALSE, 3),
  ('restaurants','seafood',      'غذای دریایی',          'Seafood',            '🦐', '#C4552D', TRUE, 1),
  ('restaurants','cafes',        'کافه',                 'Cafes',              '☕', '#8A5A2B', TRUE, 2),
  ('restaurants','fastfood',     'فست‌فود',              'Fast food',          '🍔', '#F2B33D', TRUE, 3),
  ('restaurants','local-food',   'غذای محلی بلوچی',      'Local Baluchi food',  '🍛', '#C4552D', TRUE, 4),
  ('shops','cosmetics',          'آرایشی و بهداشتی',     'Cosmetics & Hygiene','💄', '#C4552D', TRUE, 1),
  ('shops','clothing',           'پوشاک',                'Clothing',           '👗', '#0B6E8C', TRUE, 2),
  ('shops','electronics',        'موبایل و الکترونیک',   'Mobile & Electronics','📱', '#5B6770', TRUE, 3),
  ('shops','supermarket',        'سوپرمارکت',            'Supermarket',        '🛒', '#F2B33D', TRUE, 4),
  ('shops','handicrafts',        'صنایع‌دستی و سوزن‌دوزی', 'Handicrafts',      '🧵', '#8A5A2B', TRUE, 5),
  ('services','pharmacy',        'داروخانه',             'Pharmacy',           '💊', '#0B6E8C', TRUE, 1),
  ('services','medical',         'درمانی',               'Medical',            '🏥', '#C4552D', TRUE, 2),
  ('services','transport',       'حمل‌ونقل و تاکسی',     'Transport & Taxi',   '🚕', '#F2B33D', TRUE, 3),
  ('services','fuel',            'جایگاه سوخت',          'Fuel station',       '⛽', '#5B6770', TRUE, 4)
) AS v(parent, slug, name_fa, name_en, icon, color, is_business, sort_order)
JOIN categories c ON c.slug = v.parent;

-- Advertising plans (prices in Toman)
INSERT INTO plans (name_fa, name_en, description_fa, description_en, price, duration_days, featured, priority, sort_order) VALUES
('پلن یک‌ماهه',  'Monthly',   'نمایش ویژه در صفحه اصلی و بالای لیست دسته‌بندی به مدت ۳۰ روز', 'Featured on home page and top of category lists for 30 days', 300000, 30, TRUE, 1, 1),
('پلن سه‌ماهه',  'Quarterly', 'نمایش ویژه به مدت ۹۰ روز با تخفیف',                               'Featured for 90 days with a discount',                          800000, 90, TRUE, 2, 2),
('پلن سالانه',   'Yearly',    'نمایش ویژه به مدت یک سال با بالاترین اولویت',                      'Featured for one year with the highest priority',             2800000, 365, TRUE, 3, 3);

-- Default settings
INSERT INTO settings (key, value) VALUES
('site', '{
  "name_fa": "راهنمای چابهار",
  "name_en": "Chabahar Guide",
  "tagline_fa": "هر آنچه از چابهار و سواحل مکران باید بدانید",
  "tagline_en": "Everything you need to know about Chabahar and the Makran coast",
  "contact_phone": "",
  "contact_email": "",
  "instagram": "",
  "telegram": "",
  "about_fa": "این سامانه برای معرفی جاذبه‌ها، کسب‌وکارها و فرهنگ مردم چابهار و سواحل مکران ساخته شده است.",
  "about_en": "This platform introduces the attractions, businesses and culture of Chabahar and the Makran coast."
}'),
('developer', '{
  "name_fa": "نام توسعه‌دهنده",
  "name_en": "Developer name",
  "bio_fa": "توضیحات کوتاه درباره توسعه‌دهنده - از پنل سوپرادمین ویرایش کنید.",
  "bio_en": "Short bio of the developer - edit it from the super-admin panel.",
  "avatar": "",
  "email": "",
  "phone": "",
  "website": "",
  "github": "",
  "linkedin": "",
  "telegram": "",
  "instagram": ""
}'),
('map', '{
  "tile_url": "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  "attribution": "&copy; OpenStreetMap contributors",
  "routing_url": "https://router.project-osrm.org",
  "default_lat": 25.2919,
  "default_lng": 60.6430,
  "default_zoom": 12
}'),
('features', '{
  "sms_verification": false,
  "payments_enabled": false,
  "review_moderation": true,
  "photo_moderation": true,
  "business_photo_auto_approve": false,
  "business_registration": true
}'),
('sms', '{
  "provider": "log",
  "api_key": "",
  "sender": "",
  "otp_template": "",
  "otp_message_fa": "کد تایید شما در راهنمای چابهار: {code}"
}'),
('payment', '{
  "default_gateway": "aqayepardakht",
  "aqayepardakht": {"enabled": true, "pin": "", "sandbox": true},
  "irandargah":    {"enabled": true, "merchant_id": "", "sandbox": true}
}');
