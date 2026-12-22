import "server-only";
import { AppError, bad, unavailable } from "./errors";
import { getSetting } from "./settings";
import { isObject } from "./util";
import type { Row } from "./db";

/* Aqaye Pardakht and IranDargah. Amounts are stored in Toman; IranDargah expects Rial (x10). */
export const GATEWAYS = ["aqayepardakht", "irandargah"];

async function config(gateway: string) {
  const c = (await getSetting("payment"))[gateway];
  if (!isObject(c) || c.enabled !== true) throw bad("gateway_disabled");
  return { sandbox: c.sandbox !== false, pin: String(c.pin ?? ""), merchant: String(c.merchant_id ?? "") };
}
async function call(url: string, init: RequestInit): Promise<Row> {
  try {
    const r = await fetch(url, { method: "POST", signal: AbortSignal.timeout(20_000), cache: "no-store", ...init });
    return (await r.json()) as Row;
  } catch (e) {
    console.warn("[payment] gateway unreachable", (e as Error).message);
    throw unavailable("gateway_error");
  }
}
const json = (body: unknown): RequestInit => ({ headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) });

export async function startPayment(o: { gateway: string; id: string; toman: number; callback: string; mobile: string; description: string }) {
  const c = await config(o.gateway);
  if (o.gateway === "aqayepardakht") {
    const r = await call(
      "https://panel.aqayepardakht.ir/api/v2/create",
      json({ pin: c.sandbox ? "sandbox" : c.pin, amount: o.toman, callback: o.callback, invoice_id: o.id, mobile: o.mobile, description: o.description }),
    );
    if (r.status !== "success" || !r.transid) {
      console.warn("[payment] start refused", r.code ?? r.status);
      throw unavailable("gateway_error");
    }
    return { authority: String(r.transid), redirect: `https://panel.aqayepardakht.ir/startpay/${c.sandbox ? "sandbox/" : ""}${encodeURIComponent(String(r.transid))}` };
  }
  const base = `https://dargaah.com/${c.sandbox ? "sandbox/" : ""}`;
  const r = await call(`${base}payment`, {
    body: new URLSearchParams({ merchantID: c.sandbox ? "TEST" : c.merchant, amount: String(o.toman * 10), callbackURL: o.callback, orderId: o.id, mobile: o.mobile, description: o.description }),
  });
  if (String(r.status) !== "200" || !r.authority) {
    console.warn("[payment] start refused", r.status);
    throw unavailable("gateway_error");
  }
  return { authority: String(r.authority), redirect: `${base}ird/startpay/${encodeURIComponent(String(r.authority))}` };
}

export interface Verified {
  ok: boolean;
  ref: string | null;
  card: string | null;
  message: string;
}
/** Server-to-server verification with the amount stored in our own database. */
export async function verifyPayment(o: { gateway: string; authority: string; id: string; toman: number; params: Record<string, string> }): Promise<Verified> {
  const c = await config(o.gateway);
  const fail = (message: string): Verified => ({ ok: false, ref: null, card: null, message });
  if (o.gateway === "aqayepardakht") {
    if (o.params.transid !== o.authority) throw new AppError(400, "bad_request", "authority_mismatch");
    if (o.params.status === "0") return fail("canceled");
    const r = await call("https://panel.aqayepardakht.ir/api/v2/verify", json({ pin: c.sandbox ? "sandbox" : c.pin, amount: o.toman, transid: o.authority }));
    const ok = r.status === "success" && ["1", "2"].includes(String(r.code));
    return ok ? { ok, ref: o.params.tracking_number?.slice(0, 190) ?? null, card: o.params.cardnumber?.slice(0, 40) ?? null, message: "paid" } : fail(`verify_failed:${r.code}`);
  }
  if (o.params.authority !== o.authority) throw new AppError(400, "bad_request", "authority_mismatch");
  if (o.params.code !== "100") return fail("canceled");
  const r = await call(`https://dargaah.com/${c.sandbox ? "sandbox/" : ""}verification`, json({ merchantID: c.sandbox ? "TEST" : c.merchant, authority: o.authority, amount: o.toman * 10, orderId: o.id }));
  const ok = ["100", "101"].includes(String(r.status));
  return ok ? { ok, ref: r.refId ? String(r.refId) : null, card: r.cardNumber ? String(r.cardNumber) : null, message: "paid" } : fail(`verify_failed:${r.status}`);
}
