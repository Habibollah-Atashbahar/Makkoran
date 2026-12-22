import "server-only";
import { Ctx, limit } from "./context";
import { safeEqual } from "./crypto";
import { exec } from "./db";
import { forbidden, notFound, toAppError, unauthorized } from "./errors";
import * as admin from "./handlers/admin";
import * as auth from "./handlers/auth";
import * as biz from "./handlers/business";
import * as me from "./handlers/me";
import * as pay from "./handlers/payments";
import * as pub from "./handlers/public";

type Handler = (ctx: Ctx) => Promise<unknown>;
const orNotFound = async <T>(p: Promise<T | null>) => {
  const v = await p;
  if (v === null) throw notFound();
  return v;
};
const cities = admin.resource("cities");
const categories = admin.resource("categories");
const culture = admin.resource("culture");
const plans = admin.resource("plans");
const crud = (path: string, r: ReturnType<typeof admin.resource>): Record<string, Handler> => ({
  [`GET ${path}`]: r.list,
  [`POST ${path}`]: r.create,
  [`GET ${path}/:id`]: r.get,
  [`PUT ${path}/:id`]: r.update,
  [`DELETE ${path}/:id`]: r.remove,
});

const ROUTES: Record<string, Handler> = {
  // public
  "GET /health": pub.health,
  "GET /public/bootstrap": pub.bootstrap,
  "GET /cities/:slug": (c) => orNotFound(pub.city(c.params.slug)),
  "GET /places": (c) => pub.places(c.q),
  "GET /places/map": (c) => pub.mapPlaces(c.q.get("city") ?? ""),
  "GET /places/:slug": pub.place,
  "POST /places/:slug/view": pub.countView,
  "GET /photos": (c) => pub.photos(c.q),
  "GET /photos/:id": (c) => orNotFound(pub.photo(c.id())),
  "GET /culture": (c) => orNotFound(pub.cultureList(c.q.get("city") ?? "chabahar")),
  "GET /culture/:slug": (c) => orNotFound(pub.cultureOne(c.params.slug)),
  "GET /plans": pub.plans,
  // sign-in
  "POST /auth/register": auth.register,
  "POST /auth/login": auth.login,
  "POST /auth/otp": auth.requestOtp,
  "POST /auth/login-otp": auth.loginOtp,
  "POST /auth/reset-password": auth.resetPassword,
  "POST /auth/logout": auth.logout,
  "POST /auth/logout-all": auth.logoutAll,
  "GET /auth/me": auth.me,
  // user panel
  "PUT /me/profile": me.updateProfile,
  "PUT /me/password": me.changePassword,
  "POST /me/avatar": me.uploadAvatar,
  "GET /me/reviews": me.myReviews,
  "DELETE /me/reviews/:id": me.deleteReview,
  "GET /me/photos": me.myPhotos,
  "GET /me/favorites": me.favorites,
  "POST /me/favorites/:place_id": me.addFavorite,
  "DELETE /me/favorites/:place_id": me.removeFavorite,
  "POST /reviews": me.createReview,
  "POST /photos": me.uploadPhoto,
  // business panel
  "GET /business/places": biz.myPlaces,
  "POST /business/places": biz.createPlace,
  "GET /business/places/:id": biz.getPlace,
  "PUT /business/places/:id": biz.updatePlace,
  "POST /business/places/:id/cover": biz.uploadCover,
  "GET /business/places/:id/photos": biz.listPhotos,
  "POST /business/places/:id/photos": biz.uploadPhoto,
  "PUT /business/photos/:id": biz.updatePhoto,
  "DELETE /business/photos/:id": biz.deletePhoto,
  "GET /business/places/:id/items": biz.listItems,
  "POST /business/places/:id/items": biz.createItem,
  "PUT /business/items/:id": biz.updateItem,
  "DELETE /business/items/:id": biz.deleteItem,
  "POST /business/items/:id/image": biz.uploadItemImage,
  "GET /business/places/:id/reviews": biz.placeReviews,
  "POST /business/places/:id/subscribe": biz.subscribe,
  "GET /business/payments": biz.myPayments,
  // payment gateways
  "GET /payments/callback/:gateway": pay.callback,
  "POST /payments/callback/:gateway": pay.callback,
  // super admin
  ...crud("/admin/cities", cities),
  ...crud("/admin/categories", categories),
  ...crud("/admin/culture", culture),
  ...crud("/admin/plans", plans),
  "GET /admin/stats": admin.stats,
  "POST /admin/upload": admin.upload,
  "GET /admin/places": admin.listPlaces,
  "POST /admin/places": admin.createPlace,
  "GET /admin/places/:id": admin.getPlace,
  "PUT /admin/places/:id": admin.updatePlace,
  "DELETE /admin/places/:id": admin.deletePlace,
  "POST /admin/places/:id/grant": admin.grantPlace,
  "GET /admin/photos": admin.listPhotos,
  "POST /admin/photos": admin.uploadPhoto,
  "PUT /admin/photos/:id": admin.updatePhoto,
  "DELETE /admin/photos/:id": admin.deletePhoto,
  "GET /admin/reviews": admin.listReviews,
  "PUT /admin/reviews/:id": admin.updateReview,
  "DELETE /admin/reviews/:id": admin.deleteReview,
  "GET /admin/users": admin.listUsers,
  "PUT /admin/users/:id": admin.updateUser,
  "GET /admin/payments": admin.listPayments,
  "GET /admin/settings": admin.getSettings,
  "PUT /admin/settings/:key": admin.putSetting,
  "POST /admin/sms/test": admin.smsTest,
  "POST /admin/sms/broadcast": admin.smsBroadcast,
  "GET /admin/sms/logs": admin.smsLogs,
  "GET /admin/audit": admin.auditLogs,
  // Vercel Cron (daily)
  "GET /cron/cleanup": async (c) => {
    const secret = process.env.CRON_SECRET;
    if (!secret || !safeEqual(c.req.headers.get("authorization") ?? "", `Bearer ${secret}`)) throw unauthorized();
    await exec("DELETE FROM otp_codes WHERE created_at < now() - interval '1 day'");
    await exec("DELETE FROM rate_limits WHERE window_start < now() - interval '2 days'");
    await exec("DELETE FROM sms_logs WHERE created_at < now() - interval '180 days'");
    await exec("UPDATE payments SET status = 'failed', message = 'expired' WHERE status = 'pending' AND created_at < now() - interval '1 day'");
    return { ok: true };
  },
};

// exact paths win over ":param" paths
const TABLE = Object.entries(ROUTES)
  .map(([k, handler]) => {
    const [method, path] = k.split(" ");
    return { method, parts: path.slice(1).split("/"), handler };
  })
  .sort((a, b) => a.parts.filter((p) => p[0] === ":").length - b.parts.filter((p) => p[0] === ":").length);

function match(method: string, parts: string[]) {
  for (const r of TABLE) {
    if (r.method !== method || r.parts.length !== parts.length) continue;
    const params: Record<string, string> = {};
    if (r.parts.every((p, i) => (p[0] === ":" ? ((params[p.slice(1)] = parts[i]), true) : p === parts[i]))) return { handler: r.handler, params };
  }
  return null;
}

/** State-changing requests must come from a page of this very site. */
function sameOrigin(req: Request): boolean {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const from = req.headers.get("origin") ?? req.headers.get("referer");
  if (!host || !from || !URL.canParse(from)) return false;
  const site = req.headers.get("sec-fetch-site");
  return new URL(from).host === host && (!site || site === "same-origin");
}

const HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
};
const num = (k: string, d: number) => Number(process.env[k]) || d;

export async function dispatch(req: Request, parts: string[]): Promise<Response> {
  let ctx: Ctx | null = null;
  try {
    const m = match(req.method, parts);
    if (!m) throw notFound();
    ctx = new Ctx(req, m.params);
    const callback = parts[0] === "payments";
    if (req.method !== "GET") {
      if (!callback && !sameOrigin(req)) throw forbidden();
      if (parts[0] === "auth") await limit(`auth:${ctx.ip}`, num("AUTH_RATE_PER_MIN", 10), 60);
      else if (parts[0] !== "admin") await limit(`write:${ctx.ip}`, num("WRITE_RATE_PER_MIN", 60), 60);
    }
    const out = await m.handler(ctx);
    if (out instanceof Response) return out;
    return finish(ctx, Response.json(out, { headers: HEADERS }));
  } catch (e) {
    const err = toAppError(e);
    return finish(ctx, Response.json({ error: err.code, message: err.message }, { status: err.status, headers: HEADERS }));
  }
}
function finish(ctx: Ctx | null, res: Response) {
  for (const c of ctx?.cookies ?? []) res.headers.append("Set-Cookie", c);
  return res;
}
