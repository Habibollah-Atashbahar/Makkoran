import "server-only";
import { readSession, signSession } from "./crypto";
import { one, query } from "./db";
import { bad, forbidden, tooMany, unauthorized } from "./errors";

export interface AuthUser {
  id: string;
  name: string;
  role: "user" | "business" | "admin";
}
export interface UserRow extends AuthUser {
  phone: string | null;
  email: string | null;
  password_hash: string;
  is_active: boolean;
  phone_verified: boolean;
  avatar: string | null;
  token_version: number;
  created_at: string;
}

const secure = () => process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false";
// "__Host-" cookies can only be set by this exact host over https
const cookieName = () => (secure() ? "__Host-cg_session" : "cg_session");
export const SESSION_DAYS = Math.min(90, Math.max(1, Number(process.env.SESSION_DAYS) || 7));

/** Everything a handler needs to know about the current request. */
export class Ctx {
  readonly url: URL;
  readonly ip: string;
  readonly cookies: string[] = [];
  private me?: AuthUser | null;
  constructor(
    readonly req: Request,
    readonly params: Record<string, string> = {},
  ) {
    this.url = new URL(req.url);
    // Vercel overwrites these headers, so clients cannot fake them there.
    this.ip = req.headers.get("x-real-ip")?.trim() || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  }
  get q() {
    return this.url.searchParams;
  }
  id(name = "id"): number {
    const n = Number(this.params[name]);
    if (!/^\d{1,15}$/.test(this.params[name] ?? "") || n < 1) throw bad("invalid_id");
    return n;
  }
  async json(): Promise<Record<string, unknown>> {
    const text = await this.req.text();
    if (text.length > 200_000) throw bad("payload_too_large");
    try {
      const v = JSON.parse(text);
      if (typeof v !== "object" || v === null || Array.isArray(v)) throw 0;
      return v;
    } catch {
      throw bad("invalid_payload");
    }
  }
  private token(): string | null {
    const name = cookieName();
    for (const part of (this.req.headers.get("cookie") ?? "").split(";")) {
      const i = part.indexOf("=");
      if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim() || null;
    }
    return null;
  }
  /** Current user or null. Revoked/disabled sessions are rejected on every request. */
  async user(): Promise<AuthUser | null> {
    if (this.me !== undefined) return this.me;
    const t = this.token();
    const claims = t ? await readSession(t) : null;
    if (!claims) return (this.me = null);
    const u = await one<AuthUser & { is_active: boolean; token_version: number }>("SELECT id, name, role, is_active, token_version FROM users WHERE id = $1", [claims.sub]);
    return (this.me = u && u.is_active && u.token_version === claims.ver ? { id: u.id, name: u.name, role: u.role } : null);
  }
  async requireUser(): Promise<AuthUser> {
    const u = await this.user();
    if (!u) throw unauthorized();
    return u;
  }
  async requireBusiness(): Promise<AuthUser> {
    const u = await this.requireUser();
    if (u.role === "user") throw forbidden();
    return u;
  }
  async requireAdmin(): Promise<AuthUser> {
    const u = await this.requireUser();
    if (u.role !== "admin") throw forbidden();
    return u;
  }
  async startSession(u: { id: string; token_version: number }) {
    const token = await signSession({ sub: u.id, ver: u.token_version }, SESSION_DAYS);
    const s = secure() ? "; Secure" : "";
    const age = SESSION_DAYS * 86400;
    this.cookies.push(`${cookieName()}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${s}`);
    // Not a credential: only tells the browser whether asking for /api/auth/me makes sense.
    this.cookies.push(`cg_in=1; Path=/; SameSite=Lax; Max-Age=${age}${s}`);
  }
  endSession() {
    const s = secure() ? "; Secure" : "";
    this.cookies.push(`${cookieName()}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${s}`, `cg_in=; Path=/; SameSite=Lax; Max-Age=0${s}`);
  }
}

/** Fixed-window limiter in Postgres: shared by all function instances. */
export async function limit(key: string, max: number, seconds: number) {
  const r = await one<{ count: number }>(
    `INSERT INTO rate_limits AS r (key) VALUES ($1)
     ON CONFLICT (key) DO UPDATE SET
       count        = CASE WHEN r.window_start < now() - make_interval(secs => $2) THEN 1 ELSE r.count + 1 END,
       window_start = CASE WHEN r.window_start < now() - make_interval(secs => $2) THEN now() ELSE r.window_start END
     RETURNING count`,
    [key.slice(0, 200), seconds],
  );
  if ((r?.count ?? 0) > max) throw tooMany();
}

export async function audit(ctx: Ctx, actor: AuthUser, action: string, entity: string, id: unknown = "") {
  await query("INSERT INTO audit_logs (actor_id, action, entity, entity_id, ip) VALUES ($1,$2,$3,$4,$5)", [actor.id, action, entity, String(id).slice(0, 64), ctx.ip.slice(0, 64)]).catch((e) =>
    console.error("[audit]", e.message),
  );
}

/** Absolute public address of the site (used for payment callbacks). */
export function siteUrl(): string {
  const v = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) || "http://localhost:3000";
  return v.replace(/\/+$/, "");
}
