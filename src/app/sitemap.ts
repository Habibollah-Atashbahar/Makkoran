import type { MetadataRoute } from "next";
import { getBootstrap, getMapPoints } from "@/lib/server-api";
import { siteUrl } from "@/server/context";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const boot = await getBootstrap();
  const map = await getMapPoints();
  const out: MetadataRoute.Sitemap = [];
  for (const l of ["fa", "en"]) {
    for (const p of ["", "/explore", "/map", "/photos", "/culture", "/about"]) out.push({ url: `${base}/${l}${p}`, changeFrequency: "daily" });
    for (const c of boot.cities) out.push({ url: `${base}/${l}/city/${c.slug}` });
    for (const p of map.items) out.push({ url: `${base}/${l}/places/${p.slug}`, changeFrequency: "weekly" });
  }
  return out;
}
