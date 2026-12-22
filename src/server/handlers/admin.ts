import "server-only";
import { after } from "next/server";
import { invalidatePublic } from "../cache";
import { audit, type Ctx, type UserRow } from "../context";
import { hashPassword } from "../crypto";
import { exec, insert, one, query, update, type Row } from "../db";
import { bad, notFound } from "../errors";
import { deleteImage, readForm, storeImage } from "../images";
import { allMasked, saveSetting } from "../settings";
import { sendSms } from "../sms";
import { Where, cleanPayload, emptyToNull, like, normalizePhone, paged, paging, requireFields, slugify, str } from "../util";
import { checkEmail, checkPassword } from "./auth";
import { PAYMENTS, PLACE_FIELDS, normalizePlace, removePhoto, type PlaceRow } from "./business";
import { photoTarget, recalcRating, savePhoto } from "./me";
import { grantSubscription } from "./payments";

// ---------------------------------------------------------------- simple resources
interface Resource {
  table: string;
  fields: readonly string[];
  required: readonly string[];
  touch: boolean;
}
const RESOURCES: Record<string, Resource> = {
  cities: {
    table: "cities",
    fields: ["slug", "name_fa", "name_en", "province_fa", "province_en", "summary_fa", "summary_en", "description_fa", "description_en", "lat", "lng", "zoom", "cover_image", "is_active", "sort_order"],
    required: ["slug", "name_fa", "name_en", "lat", "lng"],
    touch: true,
  },
  categories: { table: "categories", fields: ["parent_id", "slug", "name_fa", "name_en", "icon", "color", "is_business", "is_active", "sort_order"], required: ["slug", "name_fa", "name_en"], touch: true },
  culture: {
    table: "culture_articles",
    fields: ["city_id", "slug", "title_fa", "title_en", "summary_fa", "summary_en", "body_fa", "body_en", "cover_image", "is_published", "sort_order"],
    required: ["city_id", "slug", "title_fa"],
    touch: true,
  },
  plans: {
    table: "plans",
    fields: ["name_fa", "name_en", "description_fa", "description_en", "price", "duration_days", "featured", "priority", "is_active", "sort_order"],
    required: ["name_fa", "price", "duration_days"],
    touch: false,
  },
};
async function payload(ctx: Ctx, r: Resource, id?: number) {
  const m = cleanPayload(await ctx.json(), r.fields);
  emptyToNull(m, ["cover_image"]);
  for (const k of r.required) if (k in m || id === undefined) requireFields(m, [k]);
  if (m.parent_id != null) {
    const parent = await one<{ parent_id: number | null }>("SELECT parent_id FROM categories WHERE id = $1", [m.parent_id]);
    if (!parent || m.parent_id === id) throw bad("invalid_field:parent_id");
  }
  return m;
}
export function resource(name: keyof typeof RESOURCES & string) {
  const r = RESOURCES[name];
  return {
    async list(ctx: Ctx) {
      await ctx.requireAdmin();
      return { items: await query(`SELECT * FROM ${r.table} ORDER BY sort_order, id`) };
    },
    async get(ctx: Ctx) {
      await ctx.requireAdmin();
      const item = await one(`SELECT * FROM ${r.table} WHERE id = $1`, [ctx.id()]);
      if (!item) throw notFound();
      return { item };
    },
    async create(ctx: Ctx) {
      const a = await ctx.requireAdmin();
      const item = await insert<Row>(r.table, await payload(ctx, r));
      await audit(ctx, a, "create", name, item.id);
      invalidatePublic();
      return { item };
    },
    async update(ctx: Ctx) {
      const a = await ctx.requireAdmin();
      const id = ctx.id();
      const item = await update(r.table, id, { ...(await payload(ctx, r, id)), ...(r.touch ? { updated_at: new Date() } : {}) });
      if (!item) throw notFound();
      await audit(ctx, a, "update", name, id);
      invalidatePublic();
      return { item };
    },
    async remove(ctx: Ctx) {
      const a = await ctx.requireAdmin();
      if (!(await exec(`DELETE FROM ${r.table} WHERE id = $1`, [ctx.id()]))) throw notFound();
      await audit(ctx, a, "delete", name, ctx.id());
      invalidatePublic();
      return { ok: true };
    },
  };
}

export async function stats(ctx: Ctx) {
  await ctx.requireAdmin();
  return one(`SELECT
    (SELECT COUNT(*)::int FROM users) AS users,
    (SELECT COUNT(*)::int FROM users WHERE role = 'business') AS businesses,
    (SELECT COUNT(*)::int FROM places) AS places,
    (SELECT COUNT(*)::int FROM places WHERE status = 'published') AS published_places,
    (SELECT COUNT(*)::int FROM places WHERE status = 'pending') AS pending_places,
    (SELECT COUNT(*)::int FROM photos WHERE status = 'pending') AS pending_photos,
    (SELECT COUNT(*)::int FROM photos WHERE status = 'approved') AS photos,
    (SELECT COUNT(*)::int FROM reviews WHERE status = 'pending') AS pending_reviews,
    (SELECT COUNT(*)::int FROM cities WHERE is_active) AS active_cities,
    (SELECT COALESCE(SUM(view_count), 0)::bigint FROM places) AS total_views,
    (SELECT COALESCE(SUM(amount), 0)::bigint FROM payments WHERE status = 'paid') AS revenue,
    (SELECT COUNT(*)::int FROM subscriptions WHERE ends_at > now()) AS active_subscriptions`);
}
export async function upload(ctx: Ctx) {
  await ctx.requireAdmin();
  return storeImage((await readForm(ctx.req)).file);
}

// ---------------------------------------------------------------- places
const count = async (from: string, w: Where) => (await one<{ n: number }>(`SELECT COUNT(*)::int AS n ${from} WHERE ${w.sql}`, w.params))?.n ?? 0;
const intParam = (ctx: Ctx, k: string) => (/^\d{1,15}$/.test(ctx.q.get(k) ?? "") ? Number(ctx.q.get(k)) : null);

export async function listPlaces(ctx: Ctx) {
  await ctx.requireAdmin();
  const { per, page, offset } = paging(ctx.q, 30);
  const w = new Where();
  const status = ctx.q.get("status");
  if (status) w.add(status, (p) => `p.status = ${p}`);
  for (const k of ["city_id", "category_id"]) {
    const v = intParam(ctx, k);
    if (v) w.add(v, (p) => `p.${k} = ${p}`);
  }
  const q = ctx.q.get("q")?.trim();
  if (q) w.add(like(q), (p) => `(p.name_fa ILIKE ${p} OR p.name_en ILIKE ${p} OR p.slug ILIKE ${p} OR u.phone ILIKE ${p})`);
  const from = "FROM places p JOIN cities ci ON ci.id = p.city_id JOIN categories c ON c.id = p.category_id LEFT JOIN users u ON u.id = p.owner_id";
  const [items, total] = await Promise.all([
    query(
      `SELECT p.id, p.slug, p.name_fa, p.name_en, p.status, p.is_featured, p.featured_until, p.cover_image, p.view_count, p.rating_avg, ci.name_fa AS city_fa,
        c.name_fa AS category_fa, c.icon AS category_icon, u.name AS owner_name, u.phone AS owner_phone, p.created_at
       ${from} WHERE ${w.sql} ORDER BY (p.status = 'pending') DESC, p.id DESC LIMIT ${per} OFFSET ${offset}`,
      w.params,
    ),
    count(from, w),
  ]);
  return paged(items, page, per, total);
}
const ADMIN_PLACE = [...PLACE_FIELDS, "slug", "status", "is_featured", "featured_until", "owner_phone"];
async function placePayload(ctx: Ctx) {
  const body = await ctx.json();
  if (body.slug === "") delete body.slug;
  const m = cleanPayload(body, ADMIN_PLACE);
  await normalizePlace(m, false);
  if (m.featured_until === "") m.featured_until = null;
  if ("owner_phone" in m) {
    const raw = m.owner_phone;
    delete m.owner_phone;
    if (!raw) m.owner_id = null;
    else {
      const phone = normalizePhone(raw);
      if (!phone) throw bad("invalid_phone");
      const u = await one<{ id: string }>("SELECT id FROM users WHERE phone = $1", [phone]);
      if (!u) throw bad("owner_not_found");
      await exec("UPDATE users SET role = 'business' WHERE id = $1 AND role = 'user'", [u.id]);
      m.owner_id = u.id;
    }
  }
  return m;
}
export async function createPlace(ctx: Ctx) {
  const a = await ctx.requireAdmin();
  const m = await placePayload(ctx);
  requireFields(m, ["name_fa", "category_id", "city_id", "lat", "lng"]);
  const item = await insert<Row>("places", { status: "published", slug: slugify(String(m.name_en || m.name_fa)), ...m });
  await audit(ctx, a, "create", "place", item.id);
  invalidatePublic();
  return { item };
}
export async function getPlace(ctx: Ctx) {
  await ctx.requireAdmin();
  const item = await one("SELECT p.*, COALESCE(u.phone, '') AS owner_phone, COALESCE(u.name, '') AS owner_name FROM places p LEFT JOIN users u ON u.id = p.owner_id WHERE p.id = $1", [ctx.id()]);
  if (!item) throw notFound();
  return { item };
}
export async function updatePlace(ctx: Ctx) {
  const a = await ctx.requireAdmin();
  const item = await update("places", ctx.id(), { ...(await placePayload(ctx)), updated_at: new Date() });
  if (!item) throw notFound();
  await audit(ctx, a, "update", "place", ctx.id());
  invalidatePublic();
  return { item };
}
export async function deletePlace(ctx: Ctx) {
  const a = await ctx.requireAdmin();
  const id = ctx.id();
  const files = await query<{ u: string | null }>("SELECT url AS u FROM photos WHERE place_id = $1 UNION SELECT image FROM items WHERE place_id = $1 UNION SELECT cover_image FROM places WHERE id = $1", [id]);
  const p = await one<PlaceRow>("DELETE FROM places WHERE id = $1 RETURNING *", [id]);
  if (!p) throw notFound();
  await Promise.all(files.map((f) => deleteImage(f.u)));
  await audit(ctx, a, "delete", "place", id);
  invalidatePublic();
  return { ok: true };
}
export async function grantPlace(ctx: Ctx) {
  const a = await ctx.requireAdmin();
  const b = await ctx.json();
  const days = Number(b.days);
  if (!Number.isInteger(days) || days < 1 || days > 3650) throw bad("invalid_field:days");
  if (!(await one("SELECT 1 FROM places WHERE id = $1", [ctx.id()]))) throw notFound();
  await grantSubscription(ctx.id(), Number.isInteger(b.plan_id) ? (b.plan_id as number) : null, null, days);
  await audit(ctx, a, "grant", "place", ctx.id());
  invalidatePublic();
  return { ok: true };
}

// ---------------------------------------------------------------- photos
export async function listPhotos(ctx: Ctx) {
  await ctx.requireAdmin();
  const { per, page, offset } = paging(ctx.q, 40);
  const w = new Where();
  const status = ctx.q.get("status");
  if (status) w.add(status, (p) => `ph.status = ${p}`);
  for (const k of ["city_id", "place_id"]) {
    const v = intParam(ctx, k);
    if (v) w.add(v, (p) => `ph.${k} = ${p}`);
  }
  const [items, total] = await Promise.all([
    query(
      `SELECT ph.*, p.name_fa AS place_fa, ci.name_fa AS city_fa, u.name AS uploader_name FROM photos ph JOIN cities ci ON ci.id = ph.city_id
       LEFT JOIN places p ON p.id = ph.place_id LEFT JOIN users u ON u.id = ph.uploader_id
       WHERE ${w.sql} ORDER BY (ph.status = 'pending') DESC, ph.id DESC LIMIT ${per} OFFSET ${offset}`,
      w.params,
    ),
    count("FROM photos ph", w),
  ]);
  return paged(items, page, per, total);
}
export async function uploadPhoto(ctx: Ctx) {
  const a = await ctx.requireAdmin();
  const { file, fields } = await readForm(ctx.req);
  const item = (await savePhoto(file, fields, { ...(await photoTarget(fields, false)), uploader_id: a.id, kind: fields.kind || "gallery", status: "approved" })) as Row;
  await audit(ctx, a, "create", "photo", item.id);
  invalidatePublic();
  return { item };
}
export async function updatePhoto(ctx: Ctx) {
  const a = await ctx.requireAdmin();
  const m = cleanPayload(await ctx.json(), ["title_fa", "title_en", "caption_fa", "caption_en", "address_fa", "address_en", "lat", "lng", "kind", "status", "sort_order", "place_id"]);
  if (m.place_id != null) Object.assign(m, await photoTarget({ place_id: String(m.place_id) }, false));
  const item = await update("photos", ctx.id(), m);
  if (!item) throw notFound();
  await audit(ctx, a, "update", "photo", ctx.id());
  invalidatePublic();
  return { item };
}
export async function deletePhoto(ctx: Ctx) {
  const a = await ctx.requireAdmin();
  const ph = await one<{ id: number; url: string }>("SELECT id, url FROM photos WHERE id = $1", [ctx.id()]);
  if (!ph) throw notFound();
  await removePhoto(ph.id, ph.url);
  await audit(ctx, a, "delete", "photo", ph.id);
  return { ok: true };
}

// ---------------------------------------------------------------- reviews
export async function listReviews(ctx: Ctx) {
  await ctx.requireAdmin();
  const { per, page, offset } = paging(ctx.q, 40);
  const w = new Where();
  const status = ctx.q.get("status");
  if (status) w.add(status, (p) => `r.status = ${p}`);
  const [items, total] = await Promise.all([
    query(
      `SELECT r.id, r.body, r.rating, r.status, r.place_id, r.photo_id, p.name_fa AS place_fa, ph.thumb_url AS photo_thumb, u.name AS user_name, u.phone AS user_phone, r.created_at
       FROM reviews r JOIN users u ON u.id = r.user_id LEFT JOIN places p ON p.id = r.place_id LEFT JOIN photos ph ON ph.id = r.photo_id
       WHERE ${w.sql} ORDER BY (r.status = 'pending') DESC, r.id DESC LIMIT ${per} OFFSET ${offset}`,
      w.params,
    ),
    count("FROM reviews r", w),
  ]);
  return paged(items, page, per, total);
}
export async function updateReview(ctx: Ctx) {
  const a = await ctx.requireAdmin();
  const { status } = await ctx.json();
  if (!["pending", "approved", "rejected"].includes(String(status))) throw bad("invalid_field:status");
  const item = await update<Row & { place_id: number | null }>("reviews", ctx.id(), { status });
  if (!item) throw notFound();
  if (item.place_id) await recalcRating(item.place_id);
  await audit(ctx, a, "moderate", "review", ctx.id());
  invalidatePublic();
  return { item };
}
export async function deleteReview(ctx: Ctx) {
  const a = await ctx.requireAdmin();
  const r = await one<{ place_id: number | null }>("DELETE FROM reviews WHERE id = $1 RETURNING place_id", [ctx.id()]);
  if (!r) throw notFound();
  if (r.place_id) await recalcRating(r.place_id);
  await audit(ctx, a, "delete", "review", ctx.id());
  invalidatePublic();
  return { ok: true };
}

// ---------------------------------------------------------------- users
const USER_COLS = "id, name, phone, email, role, is_active, phone_verified, avatar, last_login_at, created_at";
export async function listUsers(ctx: Ctx) {
  await ctx.requireAdmin();
  const { per, page, offset } = paging(ctx.q, 30);
  const w = new Where();
  const role = ctx.q.get("role");
  const q = ctx.q.get("q")?.trim();
  if (role) w.add(role, (p) => `role = ${p}`);
  if (q) w.add(like(q), (p) => `(name ILIKE ${p} OR phone ILIKE ${p} OR email ILIKE ${p})`);
  const [items, total] = await Promise.all([query(`SELECT ${USER_COLS} FROM users WHERE ${w.sql} ORDER BY created_at DESC LIMIT ${per} OFFSET ${offset}`, w.params), count("FROM users", w)]);
  return paged(items, page, per, total);
}
export async function updateUser(ctx: Ctx) {
  const a = await ctx.requireAdmin();
  const id = ctx.params.id;
  const b = await ctx.json();
  if (id === a.id && ((b.role !== undefined && b.role !== "admin") || b.is_active === false)) throw bad("cannot_demote_self");
  const m: Row = { updated_at: new Date() };
  if (b.name !== undefined) {
    const n = str(b.name, 120);
    if (n.length < 2) throw bad("invalid_field:name");
    m.name = n;
  }
  if (b.email !== undefined) m.email = checkEmail(b.email);
  let revoke = false;
  if (b.role !== undefined) {
    if (!["user", "business", "admin"].includes(String(b.role))) throw bad("invalid_field:role");
    m.role = b.role;
  }
  if (b.is_active !== undefined) {
    if (typeof b.is_active !== "boolean") throw bad("invalid_field:is_active");
    m.is_active = b.is_active;
    revoke = !b.is_active;
  }
  if (b.password) {
    m.password_hash = await hashPassword(checkPassword(b.password));
    revoke = true;
  }
  const u = await update<UserRow>("users", id, m);
  if (!u) throw notFound();
  if (revoke) await exec("UPDATE users SET token_version = token_version + 1 WHERE id = $1", [id]);
  await audit(ctx, a, "update", "user", id);
  return { item: await one(`SELECT ${USER_COLS} FROM users WHERE id = $1`, [id]) };
}

// ---------------------------------------------------------------- payments, settings, SMS, audit
export async function listPayments(ctx: Ctx) {
  await ctx.requireAdmin();
  const { per, page, offset } = paging(ctx.q, 40);
  const w = new Where();
  const status = ctx.q.get("status");
  if (status) w.add(status, (p) => `pa.status = ${p}`);
  const [items, total] = await Promise.all([query(`${PAYMENTS} WHERE ${w.sql} ORDER BY pa.created_at DESC LIMIT ${per} OFFSET ${offset}`, w.params), count("FROM payments pa", w)]);
  return paged(items, page, per, total);
}
export async function getSettings(ctx: Ctx) {
  await ctx.requireAdmin();
  return allMasked();
}
export async function putSetting(ctx: Ctx) {
  const a = await ctx.requireAdmin();
  const item = await saveSetting(ctx.params.key, await ctx.json());
  await audit(ctx, a, "update", "settings", ctx.params.key);
  return { item };
}
const message = (v: unknown) => {
  const m = str(v, 1000);
  if (!m || m.length > 700) throw bad("invalid_field:message");
  return m;
};
export async function smsTest(ctx: Ctx) {
  const a = await ctx.requireAdmin();
  const b = await ctx.json();
  const phone = normalizePhone(b.phone);
  if (!phone) throw bad("invalid_phone");
  await sendSms(phone, message(b.message));
  await audit(ctx, a, "sms_test", "sms", phone);
  return { ok: true };
}
export async function smsBroadcast(ctx: Ctx) {
  const a = await ctx.requireAdmin();
  const b = await ctx.json();
  const text = message(b.message);
  const w = new Where();
  w.raw("is_active AND phone IS NOT NULL");
  if (["user", "business", "admin"].includes(String(b.role))) w.add(b.role, (p) => `role = ${p}`);
  const phones = (await query<{ phone: string }>(`SELECT phone FROM users WHERE ${w.sql} LIMIT 2000`, w.params)).map((r) => r.phone);
  // continues after the response was sent, 10 messages at a time
  after(async () => {
    for (let i = 0; i < phones.length; i += 10) await Promise.allSettled(phones.slice(i, i + 10).map((p) => sendSms(p, text)));
  });
  await audit(ctx, a, "sms_broadcast", "sms", phones.length);
  return { queued: phones.length };
}
export async function smsLogs(ctx: Ctx) {
  await ctx.requireAdmin();
  return { items: await query("SELECT * FROM sms_logs ORDER BY id DESC LIMIT 300") };
}
export async function auditLogs(ctx: Ctx) {
  await ctx.requireAdmin();
  return {
    items: await query("SELECT l.id, u.name AS actor_name, l.action, l.entity, l.entity_id, l.ip, l.created_at FROM audit_logs l LEFT JOIN users u ON u.id = l.actor_id ORDER BY l.id DESC LIMIT 300"),
  };
}
