import "server-only";
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

export function authSecret(): string {
  const s = process.env.AUTH_SECRET || "";
  if (s.length < 32) throw new Error("AUTH_SECRET must be set and at least 32 characters long");
  return s;
}
const derive = (purpose: string) => Buffer.from(hkdfSync("sha256", authSecret(), "chabahar-guide", purpose, 32));

// ---------------- passwords (scrypt, memory-hard: 64 MB per hash) ----------------
const N = 65536;
const R = 8;
const P = 2;
const kdf = (pw: string, salt: Buffer, len: number, o: ScryptOptions) =>
  new Promise<Buffer>((ok, no) => scrypt(pw.normalize("NFKC"), salt, len, { ...o, maxmem: 256 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))));

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await kdf(pw, salt, 32, { N, r: R, p: P });
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${key.toString("base64")}`;
}
export async function verifyPassword(pw: string, hash: string): Promise<boolean> {
  const [alg, n, r, p, salt, key] = hash.split("$");
  if (alg !== "scrypt" || !key) return false;
  const want = Buffer.from(key, "base64");
  const got = await kdf(pw, Buffer.from(salt, "base64"), want.length, { N: +n, r: +r, p: +p });
  return timingSafeEqual(got, want);
}
let dummy: Promise<string> | null = null;
/** Used when the account does not exist, so the response time reveals nothing. */
export const dummyHash = () => (dummy ??= hashPassword("timing-dummy"));

// ---------------- session token ----------------
export interface Claims {
  sub: string;
  ver: number;
}
export const signSession = (c: Claims, days: number) =>
  new SignJWT({ ver: c.ver }).setProtectedHeader({ alg: "HS256" }).setSubject(c.sub).setIssuedAt().setExpirationTime(`${days}d`).sign(derive("session"));
export async function readSession(token: string): Promise<Claims | null> {
  try {
    const { payload } = await jwtVerify(token, derive("session"), { algorithms: ["HS256"] });
    return payload.sub && typeof payload.ver === "number" ? { sub: payload.sub, ver: payload.ver } : null;
  } catch {
    return null;
  }
}

export const hashCode = (phone: string, purpose: string, code: string) => createHmac("sha256", derive("otp")).update(`${phone}|${purpose}|${code}`).digest("hex");
export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// ---------------- secrets stored in the database (SMS key, gateway pins) ----------------
export function seal(plain: string): string {
  if (!plain) return "";
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", derive("settings"), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `enc:${Buffer.concat([iv, c.getAuthTag(), data]).toString("base64")}`;
}
export function unseal(v: string): string {
  if (!v.startsWith("enc:")) return v;
  try {
    const b = Buffer.from(v.slice(4), "base64");
    const d = createDecipheriv("aes-256-gcm", derive("settings"), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
  } catch {
    console.error("[settings] could not decrypt a secret - was AUTH_SECRET changed?");
    return "";
  }
}
