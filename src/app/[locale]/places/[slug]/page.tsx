import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PlaceView from "@/components/site/PlaceView";
import { isLocale, type Locale } from "@/i18n";
import { loc } from "@/lib/format";
import { getPlace } from "@/lib/server-api";

export const generateStaticParams = () => [];

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale: l, slug } = await params;
  const locale: Locale = isLocale(l) ? l : "fa";
  const d = await getPlace(slug);
  if (!d) notFound();
  return {
    title: loc(d.place, "name", locale),
    description: loc(d.place, "summary", locale),
    openGraph: { images: d.place.cover_image ? [d.place.cover_image] : [] },
  };
}

export default async function PlacePage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const d = await getPlace(slug);
  if (!d) notFound();
  return <PlaceView d={d} locale={isLocale(locale) ? locale : "fa"} />;
}
