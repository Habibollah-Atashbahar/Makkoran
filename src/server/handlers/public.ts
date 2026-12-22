import "server-only";
import { cached } from "../cache";
import { limit, type Ctx } from "../context";
import { exec, one, query, type Row } from "../db";
import { notFound } from "../errors";
import { PUBLIC_KEYS, getSetting } from "../settings";
import { Where, like, paged, paging } from "../util";

export const FEATURED = "(p.is_featured OR COALESCE(p.featured_until > now(), FALSE))";
export const CARD = `SELECT p.id, p.slug, p.name_fa, p.name_en, p.summary_fa, p.summary_en, p.address_fa, p.address_en,
  p.lat, p.lng, p.cover_image, p.rating_avg, p.rating_count, p.has_delivery, p.delivery_scope, p.fast_delivery, p.price_level,
  ${FEATURED} AS featured, c.id AS category_id, c.slug AS category_slug, c.name_fa AS category_fa, c.name_en AS category_en,
  c.icon AS category_icon, c.color AS category_color, ci.slug AS city_slug, ci.name_fa AS city_fa, ci.name_en AS city_en
  FROM places p JOIN categories c ON c.id = p.category_id JOIN cities ci ON ci.id = p.city_id`;
const PLACE_FROM = "FROM places p JOIN categories c ON c.id = p.category_id JOIN cities ci ON ci.id = p.city_id";

export async function health() {
  await query("SELECT 1");
  return { status: "ok" };
}

export const bootstrap = () =>
  cached("bootstrap", async () => {
    const [cities, categories, ...settings] = await Promise.all([
      query("SELECT * FROM cities WHERE is_active ORDER BY sort_order, id"),
      query("SELECT * FROM categories WHERE is_active ORDER BY sort_order, id"),
      ...PUBLIC_KEYS.map((k) => getSetting(k)),
    ]);
    return { cities, categories, ...Object.fromEntries(PUBLIC_KEYS.map((k, i) => [k, settings[i]])) };
  });

export const city = (slug: string) =>
  cached(`city:${slug}`, async () => {
    const c = await one<Row & { id: number }>("SELECT * FROM cities WHERE slug = $1 AND is_active", [slug]);
    if (!c) return null;
    const [category_counts, photos] = await Promise.all([
      query("SELECT category_id, COUNT(*)::int AS count FROM places WHERE city_id = $1 AND status = 'published' GROUP BY category_id", [c.id]),
      one<{ n: number }>("SELECT COUNT(*)::int AS n FROM photos WHERE city_id = $1 AND status = 'approved'", [c.id]),
    ]);
    return { city: c, category_counts, photo_count: photos?.n ?? 0 };
  });

const ORDER: Record<string, string> = {
  rating: "p.rating_avg DESC, p.rating_count DESC",
  newest: "p.created_at DESC",
  popular: "p.view_count DESC",
  name: "p.name_fa ASC",
};

export function places(q: URLSearchParams) {
  const { per, page, offset } = paging(q, 24);
  const g = (k: string) => (q.get(k) ?? "").slice(0, 80).trim();
  const f = { city: g("city"), category: g("category"), q: g("q"), delivery: g("delivery") === "true", featured: g("featured") === "true", sort: ORDER[g("sort")] ? g("sort") : "" };
  const run = async () => {
    const w = new Where();
    w.raw("p.status = 'published' AND ci.is_active");
    if (f.city) w.add(f.city, (p) => `ci.slug = ${p}`);
    if (f.category) w.add(f.category, (p) => `(c.slug = ${p} OR c.parent_id = (SELECT id FROM categories WHERE slug = ${p}))`);
    if (f.q) w.add(like(f.q), (p) => `(p.name_fa ILIKE ${p} OR p.name_en ILIKE ${p} OR p.summary_fa ILIKE ${p} OR p.summary_en ILIKE ${p} OR c.name_fa ILIKE ${p} OR c.name_en ILIKE ${p})`);
    if (f.delivery) w.raw("p.has_delivery");
    if (f.featured) w.raw(FEATURED);
    const order = ORDER[f.sort] ?? `featured DESC, p.featured_priority DESC, p.rating_avg DESC, p.view_count DESC`;
    const [items, total] = await Promise.all([
      query(`${CARD} WHERE ${w.sql} ORDER BY ${order}, p.id DESC LIMIT ${per} OFFSET ${offset}`, w.params),
      one<{ n: number }>(`SELECT COUNT(*)::int AS n ${PLACE_FROM} WHERE ${w.sql}`, w.params),
    ]);
    return paged(items, page, per, total?.n ?? 0);
  };
  // free-text searches are not cached (unbounded number of keys)
  return f.q ? run() : cached(`places:${JSON.stringify([f, per, page])}`, run);
}

export function mapPlaces(citySlug: string) {
  const slug = citySlug.slice(0, 80);
  return cached(`map:${slug}`, async () => ({
    items: await query(
      `SELECT p.id, p.slug, p.name_fa, p.name_en, p.address_fa, p.address_en, p.lat, p.lng, p.cover_image, c.slug AS category_slug,
         pc.slug AS parent_slug, c.icon, c.color, ci.slug AS city_slug
       FROM places p JOIN categories c ON c.id = p.category_id LEFT JOIN categories pc ON pc.id = c.parent_id JOIN cities ci ON ci.id = p.city_id
       WHERE p.status = 'published' AND ci.is_active AND ($1 = '' OR ci.slug = $1) ORDER BY p.id LIMIT 5000`,
      [slug],
    ),
  }));
}

export const approvedReviews = (column: "place_id" | "photo_id", id: number) =>
  query(
    `SELECT r.id, u.name AS user_name, u.avatar AS user_avatar, r.rating, r.body, r.created_at FROM reviews r JOIN users u ON u.id = r.user_id
     WHERE r.${column} = $1 AND r.status = 'approved' ORDER BY r.created_at DESC LIMIT 200`,
    [id],
  );

type PlaceRow = Row & { id: number; category_id: number; city_id: number; owner_id: string | null; status: string };
async function detail(p: PlaceRow) {
  const [category, cityRow, photos, items, reviews] = await Promise.all([
    one<Row & { parent_id: number | null }>("SELECT * FROM categories WHERE id = $1", [p.category_id]),
    one("SELECT * FROM cities WHERE id = $1", [p.city_id]),
    query("SELECT * FROM photos WHERE place_id = $1 AND status = 'approved' ORDER BY sort_order, id DESC LIMIT 200", [p.id]),
    query("SELECT * FROM items WHERE place_id = $1 ORDER BY sort_order, id", [p.id]),
    approvedReviews("place_id", p.id),
  ]);
  const parent = category?.parent_id ? await one("SELECT * FROM categories WHERE id = $1", [category.parent_id]) : null;
  const { owner_id: _owner, ...pub } = p;
  void _owner;
  return { place: pub, category, parent_category: parent, city: cityRow, photos: photos.map(({ uploader_id: _u, ...ph }) => (void _u, ph)), items, reviews };
}
const findPlace = (slug: string) => one<PlaceRow>(`SELECT p.*, ${FEATURED} AS featured FROM places p WHERE p.slug = $1`, [slug]);

export const publicPlace = (slug: string) =>
  cached(`place:${slug}`, async () => {
    const p = await findPlace(slug);
    return p?.status === "published" ? detail(p) : null;
  });

/** Owners and admins may preview pages that are not published yet. */
export async function previewPlace(ctx: Ctx, slug: string) {
  const u = await ctx.user();
  const p = u && (await findPlace(slug));
  return p && (u.role === "admin" || p.owner_id === u.id) ? detail(p) : null;
}
export async function place(ctx: Ctx) {
  const r = (await publicPlace(ctx.params.slug)) ?? (await previewPlace(ctx, ctx.params.slug));
  if (!r) throw notFound();
  return r;
}
/** One view per visitor, place and hour. */
export async function countView(ctx: Ctx) {
  try {
    await limit(`view:${ctx.ip}:${ctx.params.slug}`, 1, 3600);
  } catch {
    return { ok: true };
  }
  await exec("UPDATE places SET view_count = view_count + 1 WHERE slug = $1 AND status = 'published'", [ctx.params.slug]);
  return { ok: true };
}

const PHOTO = `SELECT ph.id, ph.url, ph.thumb_url, ph.width, ph.height, ph.blur,
  COALESCE(NULLIF(ph.title_fa, ''), p.name_fa, '') AS title_fa,
  COALESCE(NULLIF(ph.title_en, ''), NULLIF(p.name_en, ''), NULLIF(ph.title_fa, ''), p.name_fa, '') AS title_en,
  ph.caption_fa, ph.caption_en, COALESCE(NULLIF(ph.address_fa, ''), p.address_fa, '') AS address_fa,
  COALESCE(NULLIF(ph.address_en, ''), p.address_en, '') AS address_en, COALESCE(ph.lat, p.lat) AS lat, COALESCE(ph.lng, p.lng) AS lng, ph.kind,
  ph.place_id, p.slug AS place_slug, p.name_fa AS place_name_fa, p.name_en AS place_name_en, ci.slug AS city_slug, ci.name_fa AS city_fa, ci.name_en AS city_en,
  (SELECT COUNT(*)::int FROM reviews r WHERE r.photo_id = ph.id AND r.status = 'approved') AS comment_count, ph.created_at`;
const PHOTO_FROM = "FROM photos ph JOIN cities ci ON ci.id = ph.city_id LEFT JOIN places p ON p.id = ph.place_id";
const PHOTO_OK = "ph.status = 'approved' AND ci.is_active AND (p.id IS NULL OR p.status = 'published')";

export function photos(q: URLSearchParams) {
  const { per, page, offset } = paging(q, 30);
  const f = { city: (q.get("city") ?? "").slice(0, 80), kind: (q.get("kind") ?? "").slice(0, 16) };
  return cached(`photos:${JSON.stringify([f, per, page])}`, async () => {
    const w = new Where();
    w.raw(PHOTO_OK);
    if (f.city) w.add(f.city, (p) => `ci.slug = ${p}`);
    if (f.kind) w.add(f.kind, (p) => `ph.kind = ${p}`);
    const [items, total] = await Promise.all([
      query(`${PHOTO} ${PHOTO_FROM} WHERE ${w.sql} ORDER BY ph.sort_order, ph.id DESC LIMIT ${per} OFFSET ${offset}`, w.params),
      one<{ n: number }>(`SELECT COUNT(*)::int AS n ${PHOTO_FROM} WHERE ${w.sql}`, w.params),
    ]);
    return paged(items, page, per, total?.n ?? 0);
  });
}
export const photo = (id: number) =>
  cached(`photo:${id}`, async () => {
    const p = await one(`${PHOTO} ${PHOTO_FROM} WHERE ph.id = $1 AND ${PHOTO_OK}`, [id]);
    return p ? { photo: p, comments: await approvedReviews("photo_id", id) } : null;
  });

export const cultureList = (slug: string) =>
  cached(`culture:${slug}`, async () => {
    const c = await one<Row & { id: number }>("SELECT * FROM cities WHERE slug = $1 AND is_active", [slug]);
    return c ? { city: c, items: await query("SELECT * FROM culture_articles WHERE city_id = $1 AND is_published ORDER BY sort_order, id DESC", [c.id]) } : null;
  });
export const cultureOne = (slug: string) =>
  cached(`culture1:${slug}`, async () => {
    const a = await one<Row & { city_id: number }>("SELECT * FROM culture_articles WHERE slug = $1 AND is_published", [slug]);
    return a ? { article: a, city: await one("SELECT * FROM cities WHERE id = $1", [a.city_id]) } : null;
  });
export const plans = () => cached("plans", async () => ({ items: await query("SELECT * FROM plans WHERE is_active ORDER BY sort_order, id") }));
