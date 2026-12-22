import "server-only";
import { exec } from "./db";
import { unavailable } from "./errors";
import { getSetting } from "./settings";

/*
 * Providers (chosen in the admin panel):
 *   log       - test mode, messages are only written to sms_logs
 *   kavenegar - https://kavenegar.com
 *   smsir     - https://sms.ir
 */
const post = (url: string, init: RequestInit) => fetch(url, { method: "POST", signal: AbortSignal.timeout(15_000), cache: "no-store", ...init });

async function deliver(phone: string, logged: string, provider: string, call: (() => Promise<Response>) | null) {
  let ok = true;
  let response = "logged";
  if (call) {
    try {
      const r = await call();
      ok = r.ok;
      response = await r.text();
    } catch (e) {
      ok = false;
      response = (e as Error).message;
    }
  }
  await exec("INSERT INTO sms_logs (phone, message, provider, success, response) VALUES ($1,$2,$3,$4,$5)", [phone, logged, provider, ok, response.slice(0, 2000)]);
  if (!ok) throw unavailable("sms_failed");
}

export async function sendSms(phone: string, message: string, logged = message) {
  const c = await getSetting("sms");
  const key = String(c.api_key ?? "");
  const sender = String(c.sender ?? "");
  if (c.provider === "kavenegar")
    return deliver(phone, logged, "kavenegar", () => post(`https://api.kavenegar.com/v1/${encodeURIComponent(key)}/sms/send.json`, { body: new URLSearchParams({ receptor: phone, sender, message }) }));
  if (c.provider === "smsir")
    return deliver(phone, logged, "smsir", () =>
      post("https://api.sms.ir/v1/send/bulk", { headers: { "X-API-KEY": key, "Content-Type": "application/json" }, body: JSON.stringify({ lineNumber: Number(sender) || 0, messageText: message, mobiles: [phone] }) }),
    );
  // test mode shows the full text so the code can be read in the SMS log
  return deliver(phone, message, "log", null);
}

export async function sendOtp(phone: string, code: string) {
  const c = await getSetting("sms");
  const key = String(c.api_key ?? "");
  const template = String(c.otp_template ?? "");
  const hidden = "OTP ******";
  if (template && c.provider === "kavenegar")
    return deliver(phone, hidden, "kavenegar", () => post(`https://api.kavenegar.com/v1/${encodeURIComponent(key)}/verify/lookup.json`, { body: new URLSearchParams({ receptor: phone, token: code, template }) }));
  if (template && c.provider === "smsir")
    return deliver(phone, hidden, "smsir", () =>
      post("https://api.sms.ir/v1/send/verify", {
        headers: { "X-API-KEY": key, "Content-Type": "application/json" },
        body: JSON.stringify({ mobile: phone, templateId: Number(template) || 0, parameters: [{ name: "CODE", value: code }] }),
      }),
    );
  const text = String(c.otp_message_fa ?? "");
  return sendSms(phone, text.includes("{code}") ? text.replace("{code}", code) : `code: ${code}`, hidden);
}
