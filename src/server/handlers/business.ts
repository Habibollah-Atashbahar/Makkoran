import "server-only";
import { randomUUID } from "node:crypto";
import { invalidatePublic } from "../cache";
import { siteUrl, type AuthUser, type Ctx } from "../context";
import { exec, insert, one, query, update, type Row } from "../db";
import { bad, notFound } from "../errors";
import { deleteImage, readForm, storeImage } from "../images";
import { GATEWAYS, startPayment } from "../payment";
import { feature, getSetting } from "../settings";
import { cleanPayload, emptyToNull, requireFields, slugify } from "../util";
import { KINDS, savePhoto } from "./me";
import { approvedReviews } from "./public";

export const PLACE_FIELDS = [
  "name_fa", "name_en", "summary_fa", "summary_en", "description_fa", "description_en", "address_fa", "address_en", "lat", "lng", "phone", "website", "instagram",
  "opening_hours", "price_level", "has_delivery", "delivery_scope", "fast_delivery", "delivery_fee", "delivery_note", "category_id", "city_id", "cover_image",
] as const;
const ITEM_FIELDS = ["name_fa", "name_en", "description_fa", "description_en", "group_name", "price", "is_available", "sort_order", "image"] as const;

export type PlaceRow = Row & { id: number; owner_id: string | null; status: string; city_id: number; name_fa: string; cover_image: string | null };

export async function ownedPlace(u: AuthUser, id: number): Promise<PlaceRow> {
  const p = await one<PlaceRow>("SELECT * FROM places WHERE id = $1", [id]);
  if (!p || (u.role !== "admin" && p.owner_id !== u.id)) throw notFound();
  return p;
}

export async function normalizePlace(m: Row, businessOnly: boolean) {
  emptyToNull(m, ["phone", "website", "instagram", "cover_image"]);
  if (m.name_fa === "") throw bad("invalid_field:name_fa");
  if ("category_id" in m && !(await one(`SELECT 1 FROM categories WHERE id = $1 ${businessOnly ? "AND is_business" : ""}`, [m.category_id]))) throw bad("invalid_category");
  if ("city_id" in m && !(await one("SELECT 1 FROM cities WHERE id = $1", [m.city_id]))) throw bad("invalid_city");
  if (m.has_delivery === false) Object.assign(m, { delivery_scope: "none", fast_delivery: false });
  else if (m.has_delivery === true && (!m.delivery_scope || m.delivery_scope === "none")) m.delivery_scope = "city";
}

export async function myPlaces(ctx: Ctx) {
  const u = await ctx.requireBusiness();
  return { items: await query("SELECT * FROM places WHERE owner_id = $1 ORDER BY id DESC", [u.id]) };
}
export async function createPlace(ctx: Ctx) {
  const u = await ctx.requireBusiness();
  const m = cleanPayload(await ctx.json(), PLACE_FIELDS);
  requireFields(m, ["name_fa", "category_id", "city_id", "lat", "lng"]);
  await normalizePlace(m, true);
  const n = await one<{ n: number }>("SELECT COUNT(*)::int AS n FROM places WHERE owner_id = $1", [u.id]);
  if (u.role !== "admin" && (n?.n ?? 0) >= 30) throw bad("place_limit_reached");
  return { place: await insert("places", { ...m, slug: slugify(String(m.name_en || m.name_fa)), owner_id: u.id, status: "pending" }) };
}
export async function getPlace(ctx: Ctx) {
  return { place: await ownedPlace(await ctx.requireBusiness(), ctx.id()) };
}
export async function updatePlace(ctx: Ctx) {
  const u = await ctx.requireBusiness();
  const p = await ownedPlace(u, ctx.id());
  const m = cleanPayload(await ctx.json(), PLACE_FIELDS);
  await normalizePlace(m, u.role !== "admin");
  if (p.status === "rejected") m.status = "pending"; // send for review again
  const place = await update("places", p.id, { ...m, updated_at: new Date() });
  invalidatePublic();
  return { place };
}
export async function uploadCover(ctx: Ctx) {
  const p = await ownedPlace(await ctx.requireBusiness(), ctx.id());
  const { file } = await readForm(ctx.req);
  const img = await storeImage(file);
  const place = await update("places", p.id, { cover_image: img.url, updated_at: new Date() });
  // the old cover may also be a gallery photo
  if (p.cover_image && !(await one("SELECT 1 FROM photos WHERE url = $1", [p.cover_image]))) await deleteImage(p.cover_image);
  invalidatePublic();
  return { place };
}

export async function listPhotos(ctx: Ctx) {
  const p = await ownedPlace(await ctx.requireBusiness(), ctx.id());
  return { items: await query("SELECT * FROM photos WHERE place_id = $1 ORDER BY sort_order, id DESC", [p.id]) };
}
export async function uploadPhoto(ctx: Ctx) {
  const u = await ctx.requireBusiness();
  const p = await ownedPlace(u, ctx.id());
  const n = await one<{ n: number }>("SELECT COUNT(*)::int AS n FROM photos WHERE place_id = $1", [p.id]);
  if ((n?.n ?? 0) >= 200 && u.role !== "admin") throw bad("photo_limit_reached");
  const { file, fields } = await readForm(ctx.req);
  const kind = fields.kind || "gallery";
  if (!KINDS.includes(kind)) throw bad("invalid_field:kind");
  const approved = u.role === "admin" || (await feature("business_photo_auto_approve")) || !(await feature("photo_moderation"));
  const photo = await savePhoto(file, fields, { place_id: p.id, city_id: p.city_id, uploader_id: u.id, kind, status: approved ? "approved" : "pending" });
  if (approved) invalidatePublic();
  return { photo, pending: !approved };
}
async function ownedPhoto(ctx: Ctx) {
  const u = await ctx.requireBusiness();
  const ph = await one<Row & { id: number; place_id: number | null; url: string }>("SELECT * FROM photos WHERE id = $1", [ctx.id()]);
  if (!ph?.place_id) throw notFound();
  await ownedPlace(u, ph.place_id);
  return ph;
}
export async function updatePhoto(ctx: Ctx) {
  const ph = await ownedPhoto(ctx);
  const photo = await update("photos", ph.id, cleanPayload(await ctx.json(), ["title_fa", "title_en", "caption_fa", "caption_en", "kind", "sort_order"]));
  invalidatePublic();
  return { photo };
}
export async function removePhoto(id: number, url: string) {
  await exec("DELETE FROM photos WHERE id = $1", [id]);
  if (!(await one("SELECT 1 FROM places WHERE cover_image = $1", [url]))) await deleteImage(url);
  invalidatePublic();
}
export async function deletePhoto(ctx: Ctx) {
  const ph = await ownedPhoto(ctx);
  await removePhoto(ph.id, ph.url);
  return { ok: true };
}

export async function listItems(ctx: Ctx) {
  const p = await ownedPlace(await ctx.requireBusiness(), ctx.id());
  return { items: await query("SELECT * FROM items WHERE place_id = $1 ORDER BY sort_order, id", [p.id]) };
}
export async function createItem(ctx: Ctx) {
  const p = await ownedPlace(await ctx.requireBusiness(), ctx.id());
  const m = cleanPayload(await ctx.json(), ITEM_FIELDS);
  emptyToNull(m, ["image"]);
  requireFields(m, ["name_fa"]);
  const n = await one<{ n: number }>("SELECT COUNT(*)::int AS n FROM items WHERE place_id = $1", [p.id]);
  if ((n?.n ?? 0) >= 500) throw bad("item_limit_reached");
  const item = await insert("items", { ...m, place_id: p.id });
  invalidatePublic();
  return { item };
}
async function ownedItem(ctx: Ctx) {
  const u = await ctx.requireBusiness();
  const it = await one<Row & { id: number; place_id: number; image: string | null }>("SELECT * FROM items WHERE id = $1", [ctx.id()]);
  if (!it) throw notFound();
  await ownedPlace(u, it.place_id);
  return it;
}
export async function updateItem(ctx: Ctx) {
  const it = await ownedItem(ctx);
  const m = cleanPayload(await ctx.json(), ITEM_FIELDS);
  emptyToNull(m, ["image"]);
  const item = await update("items", it.id, m);
  invalidatePublic();
  return { item };
}
export async function deleteItem(ctx: Ctx) {
  const it = await ownedItem(ctx);
  await exec("DELETE FROM items WHERE id = $1", [it.id]);
  await deleteImage(it.image);
  invalidatePublic();
  return { ok: true };
}
export async function uploadItemImage(ctx: Ctx) {
  const it = await ownedItem(ctx);
  const { file } = await readForm(ctx.req);
  const img = await storeImage(file);
  const item = await update("items", it.id, { image: img.thumb_url });
  await deleteImage(it.image);
  invalidatePublic();
  return { item };
}
export async function placeReviews(ctx: Ctx) {
  const p = await ownedPlace(await ctx.requireBusiness(), ctx.id());
  return { items: await approvedReviews("place_id", p.id) };
}

export async function subscribe(ctx: Ctx) {
  const u = await ctx.requireBusiness();
  if (!(await feature("payments_enabled"))) throw bad("payments_disabled");
  const b = await ctx.json();
  const p = await ownedPlace(u, ctx.id());
  if (p.status !== "published") throw bad("place_not_published");
  const plan = await one<{ id: number; price: number; name_fa: string }>("SELECT * FROM plans WHERE id = $1 AND is_active", [Number(b.plan_id) || 0]);
  if (!plan) throw notFound();
  if (plan.price < 1000) throw bad("invalid_plan_price");
  const gateway = String(b.gateway || (await getSetting("payment")).default_gateway);
  if (!GATEWAYS.includes(gateway)) throw bad("unknown_gateway");
  const id = randomUUID();
  const mobile = (await one<{ phone: string | null }>("SELECT phone FROM users WHERE id = $1", [u.id]))?.phone ?? "";
  await insert("payments", { id, user_id: u.id, place_id: p.id, plan_id: plan.id, gateway, amount: plan.price });
  const lang = b.locale === "en" ? "en" : "fa";
  try {
    const s = await startPayment({ gateway, id, toman: plan.price, mobile, callback: `${siteUrl()}/api/payments/callback/${gateway}?pid=${id}&l=${lang}`, description: `${plan.name_fa} - ${p.name_fa}`.slice(0, 250) });
    await exec("UPDATE payments SET authority = $2 WHERE id = $1", [id, s.authority]);
    return { payment_id: id, redirect_url: s.redirect };
  } catch (e) {
    await exec("UPDATE payments SET status = 'failed', message = 'start_failed' WHERE id = $1", [id]);
    throw e;
  }
}

export const PAYMENTS = `SELECT pa.id, pa.gateway, pa.amount, pa.status, pa.ref_id, pa.message, pa.created_at, pa.verified_at, pl.name_fa AS plan_fa, pl.name_en AS plan_en,
  p.name_fa AS place_fa, p.name_en AS place_en, u.name AS user_name
  FROM payments pa LEFT JOIN plans pl ON pl.id = pa.plan_id LEFT JOIN places p ON p.id = pa.place_id LEFT JOIN users u ON u.id = pa.user_id`;
export async function myPayments(ctx: Ctx) {
  const u = await ctx.requireBusiness();
  const [items, active_subscriptions] = await Promise.all([
    query(`${PAYMENTS} WHERE pa.user_id = $1 ORDER BY pa.created_at DESC LIMIT 200`, [u.id]),
    query("SELECT s.place_id, MAX(s.ends_at) AS ends_at FROM subscriptions s JOIN places p ON p.id = s.place_id WHERE p.owner_id = $1 AND s.ends_at > now() GROUP BY s.place_id", [u.id]),
  ]);
  return { items, active_subscriptions };
}
