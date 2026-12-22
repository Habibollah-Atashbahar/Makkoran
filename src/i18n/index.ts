import en from "./en";
import fa, { type Dict } from "./fa";

export const locales = ["fa", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "fa";

export function isLocale(v: string | undefined | null): v is Locale {
  return v === "fa" || v === "en";
}

export function getDict(locale: Locale): Dict {
  return locale === "en" ? en : fa;
}

export function dirOf(locale: Locale): "rtl" | "ltr" {
  return locale === "fa" ? "rtl" : "ltr";
}

export type { Dict };
