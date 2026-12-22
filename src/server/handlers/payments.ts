import "server-only";
import { invalidatePublic } from "../cache";
import { siteUrl, type Ctx } from "../context";
import { exec, one, transaction, type Db } from "../db";
import { AppError } from "../errors";
import { verifyPayment } from "../payment";

/** Adds featured days, stacked after an active plan. */
export async function grantSubscription(placeId: number, planId: number | null, paymentId: string | null, days: number, db?: Db) {
  await exec(
    `WITH s AS (SELECT GREATEST(now(), COALESCE((SELECT MAX(ends_at) FROM subscriptions WHERE place_id = $1), now())) AS start),
     ins AS (INSERT INTO subscriptions (place_id, plan_id, payment_id, starts_at, ends_at)
             SELECT $1, $2, $3, s.start, s.start + make_interval(days => $4) FROM s RETURNING ends_at)
     UPDATE places SET featured_until = (SELECT ends_at FROM ins), updated_at = now(),
       featured_priority = GREATEST(COALESCE((SELECT priority FROM plans WHERE id = $2), 0), CASE WHEN featured_until > now() THEN featured_priority ELSE 0 END)
     WHERE id = $1`,
    [placeId, planId, paymentId, days],
    db,
  );
}

type Pay = { id: string; gateway: string; status: string; authority: string | null; amount: number; place_id: number | null; plan_id: number | null };

async function settle(gateway: string, params: Record<string, string>): Promise<boolean> {
  const pid = params.pid ?? "";
  if (!/^[0-9a-f-]{36}$/.test(pid)) return false;
  const pay = await one<Pay>("SELECT * FROM payments WHERE id = $1 AND gateway = $2", [pid, gateway]);
  if (!pay?.authority || pay.status !== "pending") return pay?.status === "paid";
  const v = await verifyPayment({ gateway, authority: pay.authority, id: pay.id, toman: pay.amount, params });
  if (!v.ok) {
    await exec("UPDATE payments SET status = 'failed', message = $2 WHERE id = $1 AND status = 'pending'", [pid, v.message.slice(0, 200)]);
    return false;
  }
  await transaction(async (db) => {
    // the conditional update makes repeated callbacks harmless
    const n = await exec("UPDATE payments SET status = 'paid', ref_id = $2, card_mask = $3, message = 'paid', verified_at = now() WHERE id = $1 AND status = 'pending'", [pid, v.ref, v.card], db);
    if (n === 1 && pay.place_id) {
      const plan = await one<{ duration_days: number }>("SELECT duration_days FROM plans WHERE id = $1", [pay.plan_id], db);
      await grantSubscription(pay.place_id, pay.plan_id, pid, plan?.duration_days ?? 30, db);
    }
  });
  invalidatePublic();
  return true;
}

export async function callback(ctx: Ctx): Promise<Response> {
  const params: Record<string, string> = {};
  if (ctx.req.method === "POST") {
    const type = ctx.req.headers.get("content-type") ?? "";
    if (type.includes("json")) for (const [k, v] of Object.entries(await ctx.json().catch(() => ({})))) params[k] = String(v);
    else for (const [k, v] of new URLSearchParams((await ctx.req.text()).slice(0, 20_000))) params[k] = v;
  }
  for (const [k, v] of ctx.q) params[k] = v; // pid always comes from our own callback URL
  let ok = false;
  try {
    ok = await settle(ctx.params.gateway, params);
  } catch (e) {
    console.warn("[payment] callback", e instanceof AppError ? e.message : e);
  }
  const lang = params.l === "en" ? "en" : "fa";
  return Response.redirect(`${siteUrl()}/${lang}/business/payments?result=${ok ? "success" : "failed"}`, 303);
}
