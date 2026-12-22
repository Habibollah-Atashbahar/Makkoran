import type { Metadata } from "next";
import { Map as MapIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PhotoTile, PlaceCardView, SectionHeader } from "@/components/site/cards";
import { CatIcon } from "@/components/site/icons";
import SearchBox from "@/components/site/SearchBox";
import { getDict, isLocale, type Locale } from "@/i18n";
import { loc, num } from "@/lib/format";
import { getBootstrap, getCity, getPhotos, getPlaces } from "@/lib/server-api";


export const generateStaticParams = () => [];

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale: l, slug } = await params;
  const d = await getCity(slug);
  const locale: Locale = isLocale(l) ? l : "fa";
  return d ? { title: loc(d.city, "name", locale), description: loc(d.city, "summary", locale) } : {};
}

export default async function CityPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale: l, slug } = await params;
  const locale: Locale = isLocale(l) ? l : "fa";
  const t = getDict(locale);
  const d = await getCity(slug);
  if (!d) notFound();
  const boot = await getBootstrap();
  const { city } = d;
  const [places, photos] = await Promise.all([
    getPlaces({ city: city.slug, per_page: "8" }),
    getPhotos({ city: city.slug, per_page: "8" }),
  ]);
  // counts per top-level category (sub-categories are added to their parent)
  const counts = new Map<number, number>();
  for (const c of d.category_counts) {
    const cat = boot.categories.find((x) => x.id === c.category_id);
    const top = cat?.parent_id ?? c.category_id;
    counts.set(top, (counts.get(top) ?? 0) + c.count);
  }
  const tops = boot.categories.filter((c) => c.parent_id === null);
  return (
    <>
      <section className="relative overflow-hidden bg-sea-900 text-white">
        {city.cover_image && <img src={city.cover_image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />}
        <div className="absolute inset-0 bg-gradient-to-t from-sea-900 via-sea-900/40" />
        <div className="container-x relative py-16 sm:py-24">
          <p className="text-sun-300">{loc(city, "province", locale)}</p>
          <h1 className="mt-2 text-4xl font-black sm:text-6xl">{loc(city, "name", locale)}</h1>
          <p className="mt-4 max-w-2xl leading-8 text-white/85">{loc(city, "summary", locale)}</p>
          <div className="mt-6 max-w-xl">
            <SearchBox extra={{ city: city.slug }} />
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href={`/${locale}/map?city=${city.slug}`} className="btn-sun">
              <MapIcon className="h-4 w-4" aria-hidden /> {t.nav.map}
            </Link>
            <Link href={`/${locale}/culture?city=${city.slug}`} className="btn border border-white/40 text-white hover:bg-white/10">
              {t.nav.culture}
            </Link>
          </div>
        </div>
      </section>
      <div className="container-x mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tops.map((c) => (
          <Link key={c.id} href={`/${locale}/explore?city=${city.slug}&category=${c.slug}`} className="card flex items-center gap-3 p-4 transition hover:-translate-y-0.5">
            <span className="text-sea-600">
              <CatIcon icon={c.icon} className="h-6 w-6" />
            </span>
            <span>
              <span className="block text-sm font-bold">{loc(c, "name", locale)}</span>
              <span className="text-xs text-ink/50">
                {num(counts.get(c.id) ?? 0, locale)} {t.home.places}
              </span>
            </span>
          </Link>
        ))}
      </div>
      {loc(city, "description", locale) && (
        <section className="container-x mt-12">
          <p className="prose-text card p-6">{loc(city, "description", locale)}</p>
        </section>
      )}
      {places && places.items.length > 0 && (
        <section className="container-x mt-12">
          <SectionHeader title={t.home.featured} href={`/${locale}/explore?city=${city.slug}`} linkLabel={t.common.seeAll} />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {places.items.map((p) => (
              <PlaceCardView key={p.id} p={p} locale={locale} t={t} />
            ))}
          </div>
        </section>
      )}
      {photos && photos.items.length > 0 && (
        <section className="container-x mt-12">
          <SectionHeader title={t.home.latestPhotos} href={`/${locale}/photos?city=${city.slug}`} linkLabel={t.common.seeAll} />
          <div className="columns-2 gap-4 sm:columns-3 lg:columns-4 [&>*]:mb-4 [&>*]:break-inside-avoid">
            {photos.items.map((ph) => (
              <PhotoTile key={ph.id} ph={ph} locale={locale} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
