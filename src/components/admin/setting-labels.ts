import type { Locale } from "@/i18n";

const L: Record<string, [fa: string, en: string]> = {
  name_fa: ["نام (فارسی)", "Name (Persian)"], name_en: ["نام (انگلیسی)", "Name (English)"], tagline_fa: ["شعار (فارسی)", "Tagline (Persian)"], tagline_en: ["شعار (انگلیسی)", "Tagline (English)"],
  contact_phone: ["تلفن تماس", "Contact phone"], contact_email: ["ایمیل تماس", "Contact email"], about_fa: ["متن درباره ما (فارسی)", "About text (Persian)"], about_en: ["متن درباره ما (انگلیسی)", "About text (English)"],
  bio_fa: ["معرفی کوتاه (فارسی)", "Bio (Persian)"], bio_en: ["معرفی کوتاه (انگلیسی)", "Bio (English)"], avatar: ["عکس", "Picture"], email: ["ایمیل", "Email"], phone: ["تلفن", "Phone"], website: ["وب‌سایت", "Website"],
  instagram: ["اینستاگرام", "Instagram"], telegram: ["تلگرام", "Telegram"], github: ["گیت‌هاب", "GitHub"], linkedin: ["لینکدین", "LinkedIn"],
  tile_url: ["آدرس کاشی‌های نقشه", "Map tile address"], attribution: ["متن حق نشر نقشه", "Map attribution"], routing_url: ["آدرس سرور مسیریابی (OSRM)", "Routing server (OSRM)"],
  default_lat: ["عرض جغرافیایی پیش‌فرض", "Default latitude"], default_lng: ["طول جغرافیایی پیش‌فرض", "Default longitude"], default_zoom: ["بزرگ‌نمایی پیش‌فرض", "Default zoom"],
  sms_verification: ["تایید شماره با پیامک", "Verify numbers by SMS"], payments_enabled: ["پرداخت آنلاین", "Online payment"], review_moderation: ["نظرات پیش از نمایش تایید شوند", "Approve reviews before showing"],
  photo_moderation: ["عکس‌ها پیش از نمایش تایید شوند", "Approve photos before showing"], business_photo_auto_approve: ["عکس کسب‌وکارها خودکار تایید شود", "Auto-approve business photos"], business_registration: ["ثبت‌نام کسب‌وکار باز باشد", "Allow business sign-up"],
  provider: ["سرویس پیامک (log = آزمایشی)", "SMS provider (log = test mode)"], api_key: ["کلید API", "API key"], sender: ["شماره خط", "Sender line"], otp_template: ["قالب کد تایید", "OTP template"], otp_message_fa: ["متن پیامک کد تایید ({code} = کد)", "OTP message ({code} = the code)"],
  default_gateway: ["درگاه پیش‌فرض", "Default gateway"], aqayepardakht: ["آقای پرداخت", "Aqaye Pardakht"], irandargah: ["ایران درگاه", "IranDargah"], enabled: ["فعال", "Enabled"], pin: ["پین درگاه", "Gateway PIN"],
  merchant_id: ["کد پذیرنده", "Merchant ID"], sandbox: ["حالت آزمایشی", "Test mode"],
};
export const settingLabel = (key: string, locale: Locale) => L[key]?.[locale === "fa" ? 0 : 1] ?? key;
