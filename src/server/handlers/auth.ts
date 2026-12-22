import "server-only";
import { randomInt, randomUUID } from "node:crypto";
import { limit, type Ctx, type UserRow } from "../context";
import { dummyHash, hashCode, hashPassword, safeEqual, verifyPassword } from "../crypto";
import { exec, insert, one, transaction } from "../db";
import { bad, conflict, forbidden, tooMany } from "../errors";
import { feature } from "../settings";
import { sendOtp } from "../sms";
import { isObject, normalizePhone, slugify, str, validEmail } from "../util";

export const publicUser = (u: UserRow) => ({
  id: u.id,
  name: u.name,
  phone: u.phone,
  email: u.email,
  role: u.role,
  avatar: u.avatar,
  phone_verified: u.phone_verified,
  created_at: u.created_at,
});

export function checkPassword(v: unknown): string {
  if (typeof v !== "string" || v.length < 8 || v.length > 128) throw bad("weak_password");
  return v;
}
export function checkEmail(v: unknown): string | null {
  const e = str(v, 190).toLowerCase();
  if (e && !validEmail(e)) throw bad("invalid_email");
  return e || null;
}
const phoneOf = (v: unknown) => {
  const p = normalizePhone(v);
  if (!p) throw bad("invalid_phone");
  return p;
};
const needSms = async () => {
  if (!(await feature("sms_verification"))) throw bad("sms_disabled");
};

/** Verifies and consumes a code: valid 2 minutes, at most 5 attempts. */
async function checkOtp(phone: string, purpose: string, code: unknown) {
  // counting the attempt first makes parallel guessing useless
  const row = await one<{ id: number; code_hash: string }>(
    `UPDATE otp_codes SET attempts = attempts + 1
     WHERE id = (SELECT id FROM otp_codes WHERE phone = $1 AND purpose = $2 AND NOT consumed AND expires_at > now() ORDER BY id DESC LIMIT 1)
       AND attempts < 5 RETURNING id, code_hash`,
    [phone, purpose],
  );
  if (!row || typeof code !== "string" || !safeEqual(hashCode(phone, purpose, code.trim()), row.code_hash)) throw bad("otp_invalid");
  if ((await exec("UPDATE otp_codes SET consumed = TRUE WHERE id = $1 AND NOT consumed", [row.id])) !== 1) throw bad("otp_invalid");
}

export async function register(ctx: Ctx) {
  const b = await ctx.json();
  const name = str(b.name, 200);
  if (name.length < 2 || name.length > 120) throw bad("invalid_field:name");
  const phone = phoneOf(b.phone);
  const email = checkEmail(b.email);
  const password = checkPassword(b.password);
  const business = b.account_type === "business";
  if (business && !(await feature("business_registration"))) throw bad("business_registration_disabled");

  const biz = business && isObject(b.business) ? b.business : null;
  const lat = Number(biz?.lat);
  const lng = Number(biz?.lng);
  const nameFa = str(biz?.name_fa, 160);
  if (biz) {
    if (nameFa.length < 2) throw bad("invalid_field:name_fa");
    if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) throw bad("invalid_field:lat");
    if (!(await one("SELECT 1 FROM categories WHERE id = $1 AND is_business AND is_active", [Number(biz.category_id) || 0]))) throw bad("invalid_category");
    if (!(await one("SELECT 1 FROM cities WHERE id = $1 AND is_active", [Number(biz.city_id) || 0]))) throw bad("invalid_city");
  }
  const sms = await feature("sms_verification");
  if (sms) {
    if (!b.otp_code) throw bad("otp_required");
    await checkOtp(phone, "register", b.otp_code);
  }
  const password_hash = await hashPassword(password);
  const u = await transaction(async (db) => {
    const user = await insert<UserRow>(
      "users",
      { id: randomUUID(), name, phone, email, password_hash, role: business ? "business" : "user", phone_verified: sms, last_login_at: new Date() },
      db,
    ).catch((e) => {
      throw e.code === "23505" ? conflict("account_exists") : e;
    });
    if (biz) {
      const scope = biz.delivery_scope === "nearby" ? "nearby" : biz.delivery_scope === "city" ? "city" : "none";
      const delivery = biz.has_delivery === true && scope !== "none";
      const nameEn = str(biz.name_en, 160);
      await insert(
        "places",
        {
          city_id: Number(biz.city_id),
          category_id: Number(biz.category_id),
          owner_id: user.id,
          slug: slugify(nameEn || nameFa),
          name_fa: nameFa,
          name_en: nameEn,
          address_fa: str(biz.address_fa, 500),
          lat,
          lng,
          phone: str(biz.phone, 40) || null,
          has_delivery: delivery,
          delivery_scope: delivery ? scope : "none",
          fast_delivery: delivery && biz.fast_delivery === true,
        },
        db,
      );
    }
    return user;
  });
  await ctx.startSession(u);
  return { user: publicUser(u) };
}

export async function login(ctx: Ctx) {
  const b = await ctx.json();
  const ident = str(b.identifier, 190).toLowerCase();
  if (!ident || typeof b.password !== "string" || b.password.length > 128) throw bad("invalid_credentials");
  const phone = normalizePhone(ident);
  const key = `login:${phone ?? ident}`;
  // 10 wrong passwords per account and 15 minutes, from any number of addresses
  const failed = await one<{ count: number }>("SELECT count FROM rate_limits WHERE key = $1 AND window_start > now() - interval '15 minutes'", [key.slice(0, 200)]);
  if ((failed?.count ?? 0) >= 10) throw tooMany();
  const u = await one<UserRow>(`SELECT * FROM users WHERE ${phone ? "phone" : "email"} = $1`, [phone ?? ident]);
  const ok = await verifyPassword(b.password, u?.password_hash ?? (await dummyHash()));
  if (!u || !ok) {
    await limit(key, 1_000_000, 900);
    throw bad("invalid_credentials");
  }
  if (!u.is_active) throw forbidden();
  await exec("DELETE FROM rate_limits WHERE key = $1", [key.slice(0, 200)]);
  await exec("UPDATE users SET last_login_at = now() WHERE id = $1", [u.id]);
  await ctx.startSession(u);
  return { user: publicUser(u) };
}

export async function requestOtp(ctx: Ctx) {
  await needSms();
  const b = await ctx.json();
  const purpose = String(b.purpose);
  if (!["register", "login", "reset"].includes(purpose)) throw bad("invalid_purpose");
  const phone = phoneOf(b.phone);
  await limit(`otp:${phone}`, 1, 60);
  await limit(`otp-day:${phone}`, 10, 86_400);
  await limit(`otp-ip:${ctx.ip}`, 20, 3_600);
  const exists = Boolean(await one("SELECT 1 FROM users WHERE phone = $1", [phone]));
  if (purpose === "register" && exists) throw conflict("account_exists");
  if (purpose === "register" || exists) {
    const code = String(randomInt(0, 100_000)).padStart(5, "0");
    await insert("otp_codes", { phone, purpose, code_hash: hashCode(phone, purpose, code), ip: ctx.ip.slice(0, 64), expires_at: new Date(Date.now() + 120_000) });
    await sendOtp(phone, code);
  }
  return { sent: true, expires_in: 120 };
}

export async function loginOtp(ctx: Ctx) {
  await needSms();
  const b = await ctx.json();
  const phone = phoneOf(b.phone);
  await checkOtp(phone, "login", b.code);
  const u = await one<UserRow>("UPDATE users SET phone_verified = TRUE, last_login_at = now() WHERE phone = $1 RETURNING *", [phone]);
  if (!u) throw bad("otp_invalid");
  if (!u.is_active) throw forbidden();
  await ctx.startSession(u);
  return { user: publicUser(u) };
}

export async function resetPassword(ctx: Ctx) {
  await needSms();
  const b = await ctx.json();
  const password = checkPassword(b.new_password);
  const phone = phoneOf(b.phone);
  await checkOtp(phone, "reset", b.code);
  const n = await exec("UPDATE users SET password_hash = $2, token_version = token_version + 1, updated_at = now() WHERE phone = $1", [phone, await hashPassword(password)]);
  if (!n) throw bad("otp_invalid");
  return { ok: true };
}

export async function logout(ctx: Ctx) {
  ctx.endSession();
  return { ok: true };
}
export async function logoutAll(ctx: Ctx) {
  const u = await ctx.requireUser();
  await exec("UPDATE users SET token_version = token_version + 1 WHERE id = $1", [u.id]);
  ctx.endSession();
  return { ok: true };
}
export async function me(ctx: Ctx) {
  const s = await ctx.user();
  const u = s && (await one<UserRow>("SELECT * FROM users WHERE id = $1", [s.id]));
  if (!u) ctx.endSession();
  return { user: u ? publicUser(u) : null };
}
