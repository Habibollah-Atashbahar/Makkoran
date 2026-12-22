// Sample content for the first start. Coordinates are approximate - correct them in the admin panel.
const place = (slug, category, name_fa, name_en, lat, lng, summary_fa, summary_en, extra = {}) => ({
  slug, category, name_fa, name_en, lat, lng, summary_fa, summary_en, description_fa: summary_fa, description_en: summary_en, ...extra,
});
export const places = [
  place("martian-mountains", "nature", "کوه‌های مریخی", "Martian Mountains", 25.43, 60.42,
    "کوه‌هایی با فرسایش شگفت‌انگیز که حس قدم زدن روی سیاره‌ای دیگر را می‌دهند؛ بهترین زمان دیدن، نور مایل صبح و عصر است.",
    "Mountains carved by erosion that feel like another planet. The low light of morning and late afternoon shows them best.", { is_featured: true }),
  place("lipar-pink-lagoon", "nature", "تالاب صورتی لیپار", "Lipar Pink Lagoon", 25.25, 60.8,
    "تالابی که در بخشی از سال به رنگ صورتی درمی‌آید و یکی از عکاسی‌ترین نقاط منطقه است.",
    "A lagoon that turns pink for part of the year - one of the most photographed spots in the region.", { is_featured: true }),
  place("tis-castle", "historical", "قلعه تاریخی تیس", "Tis Historic Castle", 25.36, 60.6,
    "بازمانده‌ی قلعه‌ای قدیمی بر فراز روستای تیس با چشم‌اندازی باز به خلیج چابهار.",
    "The remains of an old fortress above Tis village, with a wide view over Chabahar Bay.", { is_featured: true }),
  place("chabahar-seaside", "beaches", "ساحل و بلوار ساحلی چابهار", "Chabahar Seaside Boulevard", 25.295, 60.635,
    "قدم زدن غروب کنار دریای عمان، تماشای لنج‌ها و نسیم خنک دریا.", "Sunset walks by the Gulf of Oman, watching the dhows in the cool sea breeze.", { is_featured: true }),
  place("demo-sea-restaurant", "seafood", "رستوران دریایی (نمونه)", "Sea Restaurant (demo)", 25.296, 60.642,
    "کسب‌وکار نمونه برای نمایش منو، عکس غذا و ارسال سریع درون‌شهری.", "A demo business showing the menu, food photos and fast in-city delivery.",
    { has_delivery: true, delivery_scope: "city", fast_delivery: true, delivery_fee: 40000, opening_hours: "هر روز ۱۲ تا ۲۳", price_level: 2 }),
  place("demo-beach-hotel", "hotels", "هتل ساحلی (نمونه)", "Beach Hotel (demo)", 25.29, 60.63, "هتل نمونه برای نمایش صفحه‌ی اختصاصی کسب‌وکار.", "A demo hotel that shows a dedicated business page.", { price_level: 3 }),
  place("demo-ecolodge", "ecolodges", "اقامتگاه بوم‌گردی (نمونه)", "Eco-lodge (demo)", 25.355, 60.605, "اقامتگاه نمونه با حال‌وهوای محلی بلوچ، غذای خانگی و میزبانی گرم.", "A demo lodge with local Baluch character, home cooking and warm hosts.", { price_level: 1 }),
];
export const menu = [
  { name_fa: "میگو سوخاری", name_en: "Fried shrimp", price: 380000, group_name: "غذای اصلی" },
  { name_fa: "قلیه ماهی", name_en: "Ghalieh mahi (fish stew)", price: 320000, group_name: "غذای اصلی" },
  { name_fa: "چای کرک", name_en: "Karak tea", price: 45000, group_name: "نوشیدنی" },
];
const article = (slug, title_fa, title_en, body_fa, body_en) => ({ slug, title_fa, title_en, body_fa, body_en, summary_fa: body_fa.split(/[؛.]/)[0] + ".", summary_en: body_en.split(".")[0] + "." });
export const articles = [
  article("baluchi-needlework", "سوزن‌دوزی بلوچ", "Baluchi needlework",
    "سوزن‌دوزی هنر ظریف زنان بلوچ است که روی سرآستین، جلوی پیراهن و پارچه‌های تزیینی می‌نشیند.\n\nنقش‌ها هندسی‌اند و با رنگ‌های زنده دوخته می‌شوند. این هنر از شناخته‌شده‌ترین صنایع‌دستی منطقه است و بسیاری از خانواده‌ها از راه آن درآمد دارند.",
    "Baluchi needlework is the delicate craft of Baluch women, stitched on cuffs, dress fronts and decorative cloth.\n\nIts patterns are geometric and its colours vivid. It is among the best-known handicrafts of the region and a source of income for many families."),
  article("language-and-hospitality", "زبان بلوچی و مهمان‌نوازی", "Baluchi language and hospitality",
    "مردم چابهار به بلوچی و فارسی سخن می‌گویند.\n\nپذیرایی با چای و خرما، احترام به بزرگ‌ترها و باز بودن در خانه به روی مهمان، بخشی از زندگی روزمره‌ی این دیار است.",
    "People in Chabahar speak Baluchi and Persian.\n\nTea and dates for every guest, respect for elders and an open door are part of everyday life here."),
  article("fishing-and-lenj", "صیادی و لنج‌سازی", "Fishing and dhow building",
    "زندگی بسیاری از خانواده‌های ساحلی با دریا گره خورده است.\n\nصیادی سنتی و ساخت لنج‌های چوبی از پیشه‌های دیرینه‌ی سواحل مکران‌اند و هنوز می‌توان لنج‌ها را در اسکله‌ها دید.",
    "For many coastal families, life is tied to the sea.\n\nTraditional fishing and building wooden dhows are old crafts of the Makran coast, and the boats can still be seen at the piers."),
];
