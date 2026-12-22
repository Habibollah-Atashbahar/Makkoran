import { randomBytes } from "node:crypto";
import { bad } from "./errors";
import type { Row } from "./db";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,180}\.[A-Za-z]{2,24}$/;

/** Persian/Arabic digits -> latin, and Iranian mobile numbers -> 09xxxxxxxxx */
export function normalizePhone(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  let s = raw
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[^\d+]/g, "");
  if (s.startsWith("+98")) s = "0" + s.slice(3);
  else if (s.startsWith("0098")) s = "0" + s.slice(4);
  else if (s.length === 10 && s.startsWith("9")) s = "0" + s;
  return /^09\d{9}$/.test(s) ? s : null;
}

export const validEmail = (s: string) => EMAIL.test(s);

export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100)
    .replace(/-+$/, "");
  return `${base || "place"}-${randomBytes(3).toString("hex")}`;
}

/** Only our own files or https URLs are accepted in image/link fields (blocks `javascript:`). */
export function safeUrl(s: string): boolean {
  if (/^\/(uploads|demo)\//.test(s)) return !s.includes("..");
  if (!s.startsWith("https://") || /[\s"'<>]/.test(s) || s.length > 500) return false;
  return URL.canParse(s);
}

export const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function isObject(v: unknown): v is Row {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

const NUMERIC = new Set(["lat", "lng", "price", "duration_days", "zoom", "sort_order", "price_level", "delivery_fee", "priority", "city_id", "category_id", "parent_id", "place_id"]);
const BOOL = new Set(["is_active", "is_business", "is_published", "featured", "has_delivery", "fast_delivery", "is_featured", "is_available"]);
const URLS = new Set(["cover_image", "image", "avatar", "website"]);

/** Whitelists keys (mass-assignment protection), trims strings and validates common fields. */
export function cleanPayload(input: unknown, allowed: readonly string[]): Row {
  if (!isObject(input)) throw bad("invalid_payload");
  const out: Row = {};
  for (const k of allowed) {
    if (!Object.hasOwn(input, k)) continue;
    let v = input[k];
    if (typeof v === "string") v = v.trim();
    const fail = () => bad(`invalid_field:${k}`);
    if (NUMERIC.has(k)) {
      if (v !== null && (typeof v !== "number" || !Number.isFinite(v))) throw fail();
      if (typeof v === "number") {
        if (k === "lat" && Math.abs(v) > 90) throw fail();
        if (k === "lng" && Math.abs(v) > 180) throw fail();
        if (k !== "lat" && k !== "lng" && !Number.isInteger(v)) throw fail();
        if (["price", "duration_days", "delivery_fee"].includes(k) && v < 0) throw fail();
      }
    } else if (BOOL.has(k)) {
      if (typeof v !== "boolean") throw fail();
    } else {
      if (v !== null && typeof v !== "string") throw fail();
      const s = (v ?? "") as string;
      if (s.length > 20_000 || s.includes("\0")) throw fail();
      if (k === "slug" && !(SLUG.test(s) && s.length <= 140)) throw fail();
      if (k === "color" && !/^#[0-9a-fA-F]{6}$/.test(s)) throw fail();
      if (URLS.has(k) && s && !safeUrl(s)) throw fail();
    }
    out[k] = v;
  }
  return out;
}

export function emptyToNull(m: Row, keys: readonly string[]) {
  for (const k of keys) if (m[k] === "") m[k] = null;
}
export function requireFields(m: Row, keys: readonly string[]) {
  for (const k of keys) if (m[k] === undefined || m[k] === null || m[k] === "") throw bad(`invalid_field:${k}`);
}

export function paging(q: URLSearchParams, def: number) {
  const n = (k: string, d: number) => {
    const v = Number(q.get(k));
    return Number.isInteger(v) && v > 0 ? v : d;
  };
  const per = Math.min(100, n("per_page", def));
  const page = Math.min(10_000, n("page", 1));
  return { per, page, offset: (page - 1) * per };
}
export const paged = <T>(items: T[], page: number, per: number, total: number) => ({ items, page, per_page: per, total, pages: Math.ceil(total / per) });
export const like = (s: string) => `%${s.trim().slice(0, 80).replace(/[\\%_]/g, "\\$&")}%`;

/** Collects SQL conditions with numbered parameters. */
export class Where {
  params: unknown[] = [];
  private parts: string[] = [];
  raw(sql: string) {
    this.parts.push(sql);
  }
  add(value: unknown, sql: (p: string) => string) {
    this.params.push(value);
    this.parts.push(sql(`$${this.params.length}`));
  }
  get sql() {
    return this.parts.length ? this.parts.join(" AND ") : "TRUE";
  }
}
