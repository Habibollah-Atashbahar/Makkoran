import type { Metadata } from "next";
import MapExplorer from "@/components/map/MapExplorer";
import { getDict, isLocale } from "@/i18n";

// Depends on the query string, so it is rendered per request; its data still comes from the cache.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: getDict(isLocale(locale) ? locale : "fa").map.title };
}

export default async function MapPage({ searchParams }: { searchParams: Promise<{ city?: string; to?: string; lat?: string; lng?: string }> }) {
  const sp = await searchParams;
  const lat = Number(sp.lat);
  const lng = Number(sp.lng);
  const point = Number.isFinite(lat) && Number.isFinite(lng) && sp.lat && sp.lng ? { lat, lng } : undefined;
  return <MapExplorer initialCity={sp.city} initialTo={sp.to} initialPoint={point} />;
}
