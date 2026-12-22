import "server-only";
import { cache } from "react";
import { invalidatePublic } from "./cache";
import { seal, unseal } from "./crypto";
import { exec, query, type Row } from "./db";
import { bad, notFound } from "./errors";
import { isObject, safeUrl } from "./util";

export const KEYS = ["site", "developer", "map", "features", "sms", "payment"] as const;
export const PUBLIC_KEYS = ["site", "developer", "map", "features"] as const;
/** Encrypted in the database and never sent to the browser in clear text. */
const SECRETS: Record<string, string[][]> = {
  sms: [["api_key"]],
  payment: [
    ["aqayepardakht", "pin"],
    ["irandargah", "merchant_id"],
  ],
};
const MASK = "••••";

const at = (o: unknown, path: string[]) => path.reduce<unknown>((a, k) => (isObject(a) ? a[k] : undefined), o);
function put(o: Row, path: string[], v: unknown) {
  const parent = at(o, path.slice(0, -1));
  if (isObject(parent)) parent[path[path.length - 1]] = v;
}

const load = cache(async () => {
  const rows = await query<{ key: string; value: Row }>("SELECT key, value FROM settings");
  return Object.fromEntries(rows.map((r) => [r.key, r.value])) as Record<string, Row>;
});

/** Settings with decrypted secrets - server use only. */
export async function getSetting(key: string): Promise<Row> {
  const v = structuredClone((await load())[key] ?? {});
  for (const p of SECRETS[key] ?? []) {
    const s = at(v, p);
    if (typeof s === "string") put(v, p, unseal(s));
  }
  return v;
}
export const feature = async (name: string) => (await getSetting("features"))[name] === true;

function masked(key: string, v: Row): Row {
  for (const p of SECRETS[key] ?? []) {
    const s = at(v, p);
    if (typeof s === "string" && s) put(v, p, MASK + (s.length > 8 ? s.slice(-4) : ""));
  }
  return v;
}
export async function allMasked() {
  const out: Row = {};
  for (const k of KEYS) out[k] = masked(k, await getSetting(k));
  return out;
}

export async function saveSetting(key: string, value: Row): Promise<Row> {
  if (!(KEYS as readonly string[]).includes(key)) throw notFound();
  if (JSON.stringify(value).length > 64_000) throw bad("value_too_long");
  const s = (k: string) => (typeof value[k] === "string" ? (value[k] as string) : "");
  if (key === "features" && Object.values(value).some((x) => typeof x !== "boolean")) throw bad("features_must_be_boolean");
  if (key === "map") for (const k of ["tile_url", "routing_url"]) if (!/^https:\/\//.test(s(k))) throw bad(`invalid_field:${k}`);
  if (key === "sms" && !["log", "kavenegar", "smsir"].includes(s("provider"))) throw bad("invalid_field:provider");
  if (key === "developer" && s("avatar") && !safeUrl(s("avatar"))) throw bad("invalid_field:avatar");
  if (key === "payment" && !["aqayepardakht", "irandargah"].includes(s("default_gateway"))) throw bad("invalid_field:default_gateway");

  const old = await getSetting(key);
  const clear = structuredClone(value);
  for (const p of SECRETS[key] ?? []) {
    const v = at(clear, p);
    if (typeof v === "string" && v.startsWith(MASK)) put(clear, p, at(old, p) ?? ""); // unchanged
  }
  const stored = structuredClone(clear);
  for (const p of SECRETS[key] ?? []) put(stored, p, seal(String(at(stored, p) ?? "").trim()));
  await exec("INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()", [key, JSON.stringify(stored)]);
  invalidatePublic();
  return masked(key, clear);
}
