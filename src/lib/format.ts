import type { Locale } from "@/i18n";

/** Pick a localized field: loc(place, "name", "en") -> place.name_en (falls back to fa). */
export function loc<T extends object>(obj: T | null | undefined, field: string, locale: Locale): string {
  if (!obj) return "";
  const o = obj as Record<string, unknown>;
  const v = o[`${field}_${locale}`];
  if (typeof v === "string" && v.trim()) return v;
  const fb = o[`${field}_fa`];
  return typeof fb === "string" ? fb : "";
}

export function num(n: number, locale: Locale, opts?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US", opts).format(n);
}

export function price(n: number, locale: Locale, toman: string): string {
  return `${num(n, locale)} ${toman}`;
}

export function date(iso: string | null | undefined, locale: Locale): string {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR-u-ca-persian" : "en-GB", { dateStyle: "medium" }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function cls(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

/** Only allow our own uploads or https URLs to be rendered as links/images. */
export function safeHref(u: string | null | undefined): string | undefined {
  if (!u) return undefined;
  if (/^\/(uploads|demo)\//.test(u) || u.startsWith("https://")) return u;
  return undefined;
}

/** Our pictures are stored twice: "...-l.webp" (large) and "...-t.webp" (640px). */
export const thumb = (u: string): string => u.replace(/-l\.webp$/, "-t.webp");
export const srcSet = (u: string): string | undefined => (u.endsWith("-l.webp") ? `${thumb(u)} 640w, ${u} 1920w` : undefined);
