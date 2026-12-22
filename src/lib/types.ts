export type Role = "user" | "business" | "admin";

export interface User {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  role: Role;
  avatar: string | null;
  phone_verified: boolean;
  created_at: string;
}

export interface City {
  id: number;
  slug: string;
  name_fa: string;
  name_en: string;
  province_fa: string;
  province_en: string;
  summary_fa: string;
  summary_en: string;
  description_fa: string;
  description_en: string;
  lat: number;
  lng: number;
  zoom: number;
  cover_image: string | null;
  is_active: boolean;
  sort_order: number;
}

export interface Category {
  id: number;
  parent_id: number | null;
  slug: string;
  name_fa: string;
  name_en: string;
  icon: string;
  color: string;
  is_business: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface MapSettings {
  tile_url: string;
  attribution: string;
  routing_url: string;
  default_lat: number;
  default_lng: number;
  default_zoom: number;
}

export interface Features {
  sms_verification: boolean;
  payments_enabled: boolean;
  review_moderation: boolean;
  photo_moderation: boolean;
  business_photo_auto_approve: boolean;
  business_registration: boolean;
}

export type SiteSettings = Record<string, string>;

export interface Bootstrap {
  cities: City[];
  categories: Category[];
  site: SiteSettings;
  developer: Record<string, string>;
  map: MapSettings;
  features: Features;
}

export interface PlaceCard {
  id: number;
  slug: string;
  name_fa: string;
  name_en: string;
  summary_fa: string;
  summary_en: string;
  address_fa: string;
  address_en: string;
  lat: number;
  lng: number;
  cover_image: string | null;
  rating_avg: number;
  rating_count: number;
  has_delivery: boolean;
  delivery_scope: string;
  fast_delivery: boolean;
  price_level: number;
  featured: boolean;
  category_id: number;
  category_slug: string;
  category_fa: string;
  category_en: string;
  category_icon: string;
  category_color: string;
  city_slug: string;
  city_fa: string;
  city_en: string;
}

export interface Place {
  id: number;
  city_id: number;
  category_id: number;
  slug: string;
  name_fa: string;
  name_en: string;
  summary_fa: string;
  summary_en: string;
  description_fa: string;
  description_en: string;
  address_fa: string;
  address_en: string;
  lat: number;
  lng: number;
  phone: string | null;
  website: string | null;
  instagram: string | null;
  opening_hours: string;
  price_level: number;
  cover_image: string | null;
  has_delivery: boolean;
  delivery_scope: "none" | "city" | "nearby";
  fast_delivery: boolean;
  delivery_fee: number;
  delivery_note: string;
  status: "pending" | "published" | "rejected" | "hidden";
  is_featured: boolean;
  featured_until: string | null;
  featured?: boolean;
  rating_avg: number;
  rating_count: number;
  view_count: number;
  created_at: string;
  updated_at: string;
  owner_id?: string | null;
}

export interface Photo {
  id: number;
  place_id: number | null;
  city_id: number;
  url: string;
  thumb_url: string;
  width: number;
  height: number;
  title_fa: string;
  title_en: string;
  caption_fa: string;
  caption_en: string;
  address_fa: string;
  address_en: string;
  lat: number | null;
  lng: number | null;
  kind: string;
  status: string;
  sort_order: number;
  created_at: string;
}

export interface PhotoCard {
  id: number;
  url: string;
  thumb_url: string;
  width: number;
  height: number;
  title_fa: string;
  title_en: string;
  caption_fa: string;
  caption_en: string;
  address_fa: string;
  address_en: string;
  lat: number | null;
  lng: number | null;
  kind: string;
  place_id: number | null;
  place_slug: string | null;
  place_name_fa: string | null;
  place_name_en: string | null;
  city_slug: string;
  city_fa: string;
  city_en: string;
  comment_count: number;
  blur?: string;
  created_at: string;
}

export interface Item {
  id: number;
  place_id: number;
  name_fa: string;
  name_en: string;
  description_fa: string;
  description_en: string;
  group_name: string;
  price: number;
  image: string | null;
  is_available: boolean;
  sort_order: number;
}

export interface PublicReview {
  id: number;
  user_name: string;
  user_avatar: string | null;
  rating: number | null;
  body: string;
  created_at: string;
}

export interface PlaceDetail {
  place: Place;
  category: Category | null;
  parent_category: Category | null;
  city: City | null;
  photos: Photo[];
  items: Item[];
  reviews: PublicReview[];
}

export interface Paged<T> {
  items: T[];
  page: number;
  per_page: number;
  total: number;
  pages: number;
}

export interface MapPoint {
  id: number;
  slug: string;
  name_fa: string;
  name_en: string;
  address_fa: string;
  address_en: string;
  lat: number;
  lng: number;
  cover_image: string | null;
  category_slug: string;
  parent_slug: string | null;
  icon: string;
  color: string;
  city_slug: string;
}

export interface CultureArticle {
  id: number;
  city_id: number;
  slug: string;
  title_fa: string;
  title_en: string;
  summary_fa: string;
  summary_en: string;
  body_fa: string;
  body_en: string;
  cover_image: string | null;
  is_published: boolean;
  sort_order: number;
  created_at: string;
}

export interface Plan {
  id: number;
  name_fa: string;
  name_en: string;
  description_fa: string;
  description_en: string;
  price: number;
  duration_days: number;
  featured: boolean;
  priority: number;
  is_active: boolean;
}
