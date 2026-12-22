import "server-only";
import { invalidatePublic } from "../cache";
import type { Ctx, UserRow } from "../context";
import { hashPassword, verifyPassword } from "../crypto";
import { exec, insert, one, query, type Row } from "../db";
import { bad, conflict, notFound } from "../errors";
import { deleteImage, readForm, storeImage } from "../images";
import { feature } from "../settings";
import { str } from "../util";
import { checkEmail, checkPassword, publicUser } from "./auth";
import { CARD } from "./public";

export async function updateProfile(ctx: Ctx) {
  const me = await ctx.requireUser();
  const b = await ctx.json();
  const name = str(b.name, 200);
  if (name.length < 2 || name.length > 120) throw bad("invalid_field:name");
  const u = await one<UserRow>("UPDATE users SET name = $2, email = $3, updated_at = now() WHERE id = $1 RETURNING *", [me.id, name, checkEmail(b.email)]);
  return { user: publicUser(u!) };
}

export async function changePassword(ctx: Ctx) {
  const me = await ctx.requireUser();
  const b = await ctx.json();
  const next = checkPassword(b.new_password);
  const cur = await one<UserRow>("SELECT * FROM users WHERE id = $1", [me.id]);
  if (typeof b.current_password !== "string" || b.current_password.length > 128 || !(await verifyPassword(b.current_password, cur!.password_hash))) throw bad("wrong_password");
  // bumping token_version signs out every other device
  const u = await one<UserRow>("UPDATE users SET password_hash = $2, token_version = token_version + 1, updated_at = now() WHERE id = $1 RETURNING *", [me.id, await hashPassword(next)]);
  await ctx.startSession(u!);
  return { ok: true };
}

export async function uploadAvatar(ctx: Ctx) {
  const me = await ctx.requireUser();
  const { file } = await readForm(ctx.req);
  const img = await storeImage(file);
  const old = await one<{ avatar: string | null }>("SELECT avatar FROM users WHERE id = $1", [me.id]);
  const u = await one<UserRow>("UPDATE users SET avatar = $2 WHERE id = $1 RETURNING *", [me.id, img.thumb_url]);
  await deleteImage(old?.avatar);
  invalidatePublic();
  return { user: publicUser(u!) };
}

export async function createReview(ctx: Ctx) {
  const me = await ctx.requireUser();
  const b = await ctx.json();
  const body = str(b.body, 5000);
  if (body.length < 2 || body.length > 2000) throw bad("invalid_field:body");
  const placeId = Number.isInteger(b.place_id) ? (b.place_id as number) : null;
  const photoId = Number.isInteger(b.photo_id) ? (b.photo_id as number) : null;
  if ((placeId === null) === (photoId === null)) throw bad("target_required");
  const r = Number(b.rating);
  const rating = placeId !== null && Number.isInteger(r) && r >= 1 && r <= 5 ? r : null;
  if (placeId !== null) {
    if (!(await one("SELECT 1 FROM places WHERE id = $1 AND status = 'published'", [placeId]))) throw notFound();
    if (rating && (await one("SELECT 1 FROM reviews WHERE user_id = $1 AND place_id = $2 AND rating IS NOT NULL AND status <> 'rejected'", [me.id, placeId]))) throw conflict("already_reviewed");
  } else if (!(await one("SELECT 1 FROM photos WHERE id = $1 AND status = 'approved'", [photoId]))) throw notFound();
  const pending = me.role !== "admin" && (await feature("review_moderation"));
  const review = await insert("reviews", { user_id: me.id, place_id: placeId, photo_id: photoId, rating, body, status: pending ? "pending" : "approved" });
  if (!pending) {
    if (placeId) await recalcRating(placeId);
    invalidatePublic();
  }
  return { review, pending };
}

export const recalcRating = (placeId: number) =>
  exec(
    `UPDATE places SET rating_avg = COALESCE(s.a, 0), rating_count = s.n
     FROM (SELECT AVG(rating)::float8 AS a, COUNT(rating)::int AS n FROM reviews WHERE place_id = $1 AND status = 'approved') s WHERE id = $1`,
    [placeId],
  );

export async function myReviews(ctx: Ctx) {
  const me = await ctx.requireUser();
  return {
    items: await query(
      `SELECT r.id, r.place_id, r.photo_id, r.rating, r.body, r.status, r.created_at, p.slug AS place_slug, p.name_fa AS place_name_fa, p.name_en AS place_name_en
       FROM reviews r LEFT JOIN places p ON p.id = r.place_id WHERE r.user_id = $1 ORDER BY r.id DESC LIMIT 500`,
      [me.id],
    ),
  };
}
export async function deleteReview(ctx: Ctx) {
  const me = await ctx.requireUser();
  const r = await one<{ place_id: number | null }>("DELETE FROM reviews WHERE id = $1 AND user_id = $2 RETURNING place_id", [ctx.id(), me.id]);
  if (!r) throw notFound();
  if (r.place_id) await recalcRating(r.place_id);
  invalidatePublic();
  return { ok: true };
}

const coord = (v: string | undefined, max: number) => {
  const n = Number(v);
  return v && Number.isFinite(n) && Math.abs(n) <= max ? n : null;
};
export const KINDS = ["gallery", "food", "product", "ad", "interior", "exterior"];
/** Builds a photos row from an upload form and stores the picture. */
export async function savePhoto(file: Buffer, f: Record<string, string>, base: Row) {
  const { url, thumb_url, width, height, blur } = await storeImage(file);
  const t = (k: string, n: number) => str(f[k], n);
  try {
    return await insert("photos", {
      url,
      thumb_url,
      width,
      height,
      blur,
      title_fa: t("title_fa", 200),
      title_en: t("title_en", 200),
      caption_fa: t("caption_fa", 2000),
      caption_en: t("caption_en", 2000),
      address_fa: t("address_fa", 500),
      address_en: t("address_en", 500),
      lat: coord(f.lat, 90),
      lng: coord(f.lng, 180),
      sort_order: Number.isInteger(Number(f.sort_order)) ? Number(f.sort_order) : 0,
      ...base,
    });
  } catch (e) {
    await deleteImage(url);
    throw e;
  }
}
/** Resolves place_id / city_id of an upload. */
export async function photoTarget(f: Record<string, string>, publishedOnly: boolean) {
  if (f.place_id) {
    const p = await one<{ id: number; city_id: number }>(`SELECT id, city_id FROM places WHERE id = $1 ${publishedOnly ? "AND status = 'published'" : ""}`, [Number(f.place_id) || 0]);
    if (!p) throw bad("invalid_place");
    return { place_id: p.id, city_id: p.city_id };
  }
  if (!f.city_id) throw bad("city_required");
  const c = await one<{ id: number }>("SELECT id FROM cities WHERE id = $1", [Number(f.city_id) || 0]);
  if (!c) throw bad("invalid_city");
  return { place_id: null, city_id: c.id };
}

export async function uploadPhoto(ctx: Ctx) {
  const me = await ctx.requireUser();
  const { file, fields } = await readForm(ctx.req);
  const target = await photoTarget(fields, true);
  if (me.role !== "admin") {
    const n = await one<{ n: number }>("SELECT COUNT(*)::int AS n FROM photos WHERE uploader_id = $1 AND created_at > now() - interval '1 day'", [me.id]);
    if ((n?.n ?? 0) >= 50) throw bad("photo_limit_reached");
  }
  const pending = me.role !== "admin" && (await feature("photo_moderation"));
  const photo = await savePhoto(file, fields, { ...target, uploader_id: me.id, kind: "gallery", sort_order: 0, status: pending ? "pending" : "approved" });
  if (!pending) invalidatePublic();
  return { photo, pending };
}
export async function myPhotos(ctx: Ctx) {
  const me = await ctx.requireUser();
  return { items: await query("SELECT * FROM photos WHERE uploader_id = $1 ORDER BY id DESC LIMIT 500", [me.id]) };
}

export async function favorites(ctx: Ctx) {
  const me = await ctx.requireUser();
  return { items: await query(`${CARD} JOIN favorites f ON f.place_id = p.id WHERE f.user_id = $1 AND p.status = 'published' ORDER BY f.created_at DESC LIMIT 500`, [me.id]) };
}
export async function addFavorite(ctx: Ctx) {
  const me = await ctx.requireUser();
  await exec("INSERT INTO favorites (user_id, place_id) SELECT $1, id FROM places WHERE id = $2 AND status = 'published' ON CONFLICT DO NOTHING", [me.id, ctx.id("place_id")]);
  return { ok: true };
}
export async function removeFavorite(ctx: Ctx) {
  const me = await ctx.requireUser();
  await exec("DELETE FROM favorites WHERE user_id = $1 AND place_id = $2", [me.id, ctx.id("place_id")]);
  return { ok: true };
}
