import { Compass, Map as MapIcon } from "lucide-react";
import Link from "next/link";
import HeroScene from "@/components/site/HeroScene";
import { CatIcon } from "@/components/site/icons";
import { CategoryChips, PhotoTile, PlaceCardView, SectionHeader } from "@/components/site/cards";
import SearchBox from "@/components/site/SearchBox";
import { getDict, isLocale, type Locale } from "@/i18n";
import { loc } from "@/lib/format";
import { getBootstrap, getPhotos, getPlaces } from "@/lib/server-api";

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "fa";
  const t = getDict(locale);
  const boot = await getBootstrap();
  const [featured, top, photos] = await Promise.all([
    getPlaces({ featured: "true", per_page: "8" }),
    getPlaces({ per_page: "8", sort: "rating" }),
    getPhotos({ per_page: "8" }),
  ]);
  const featuredList = featured?.items.length ? featured.items : (top?.items ?? []);
  const topCats = boot.categories.filter((c) => c.parent_id === null);
  const mainCity = boot.cities[0];

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden bg-[linear-gradient(180deg,#7ec4db_0%,#b9e0ea_48%,#f4ecd6_100%)] text-sea-900">
        <HeroScene />
        <div className="container-x relative pt-14 pb-72 sm:pt-20 sm:pb-[25rem]">
          <h1 className="max-w-2xl text-[1.9rem] leading-[1.45] font-black text-balance sm:text-5xl sm:leading-[1.35]">{t.home.heroTitle}</h1>
          <p className="mt-4 max-w-xl text-base leading-8 text-sea-900/85 sm:text-lg">{t.home.heroText}</p>
          <div className="mt-7 max-w-xl">
            <SearchBox />
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href={`/${locale}/explore`} className="btn-primary">
              <Compass className="h-4 w-4" aria-hidden /> {t.home.exploreCta}
            </Link>
            <Link href={`/${locale}/map`} className="btn bg-white/80 text-sea-700 hover:bg-white">
              <MapIcon className="h-4 w-4" aria-hidden /> {t.home.mapCta}
            </Link>
          </div>
        </div>
      </section>

      {/* CATEGORIES */}
      <section className="container-x relative mt-8">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 sm:gap-3 lg:grid-cols-9">
          {topCats.map((c) => (
            <Link
              key={c.id}
              href={`/${locale}/explore?category=${c.slug}`}
              className="card group flex flex-col items-center gap-2 px-2 py-4 text-center transition hover:-translate-y-1"
            >
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sea-50 text-sea-600 transition-colors group-hover:bg-sea-500 group-hover:text-white">
                <CatIcon icon={c.icon} className="h-6 w-6" />
              </span>
              <span className="text-xs font-semibold text-ink/80 sm:text-sm">{loc(c, "name", locale)}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* FEATURED */}
      {featuredList.length > 0 && (
        <section className="container-x reveal mt-16">
          <SectionHeader title={t.home.featured} href={`/${locale}/explore`} linkLabel={t.common.seeAll} />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featuredList.map((p) => (
              <PlaceCardView key={p.id} p={p} locale={locale} t={t} />
            ))}
          </div>
        </section>
      )}

      {/* CULTURE BAND */}
      <section className="container-x reveal mt-16">
        <div className="relative overflow-hidden rounded-[2rem] bg-sun-500 p-8 text-sea-900 sm:p-12">
          <div className="absolute -end-10 -top-10 h-48 w-48 rounded-full bg-sea-300/40" aria-hidden />
          <div className="absolute -bottom-16 start-1/3 h-40 w-72 rounded-[50%] bg-white/30" aria-hidden />
          <div className="relative max-w-2xl">
            <h2 className="text-2xl font-black sm:text-3xl">{t.home.cultureTitle}</h2>
            <p className="mt-3 leading-8 text-sea-900/80">{t.home.cultureText}</p>
            <Link href={`/${locale}/culture`} className="btn-primary mt-6">
              {t.home.cultureCta}
            </Link>
          </div>
        </div>
      </section>

      {/* PHOTOS */}
      {photos && photos.items.length > 0 && (
        <section className="container-x reveal mt-16">
          <SectionHeader title={t.home.latestPhotos} href={`/${locale}/photos`} linkLabel={t.common.seeAll} />
          <div className="columns-2 gap-4 sm:columns-3 lg:columns-4 [&>*]:mb-4 [&>*]:break-inside-avoid">
            {photos.items.map((ph) => (
              <PhotoTile key={ph.id} ph={ph} locale={locale} />
            ))}
          </div>
        </section>
      )}

      {/* CITIES */}
      {boot.cities.length > 0 && (
        <section className="container-x reveal mt-16">
          <SectionHeader title={t.home.cities} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {boot.cities.map((c) => (
              <Link key={c.id} href={`/${locale}/city/${c.slug}`} className="card group relative overflow-hidden p-6 transition hover:-translate-y-0.5">
                <div className="absolute -end-6 -top-6 h-20 w-20 rounded-full bg-sea-100 transition group-hover:scale-125" aria-hidden />
                <h3 className="relative text-xl font-extrabold text-sea-900">{loc(c, "name", locale)}</h3>
                <p className="relative mt-2 line-clamp-3 text-sm leading-6 text-ink/65">{loc(c, "summary", locale) || loc(c, "province", locale)}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* BUSINESS CTA */}
      {boot.features.business_registration && (
        <section className="container-x reveal mt-16">
          <div className="card flex flex-col items-start justify-between gap-6 border-s-8 border-sea-300 p-8 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-2xl font-black text-sea-900">{t.home.businessTitle}</h2>
              <p className="mt-2 max-w-xl leading-7 text-ink/70">{t.home.businessText}</p>
            </div>
            <Link href={`/${locale}/register?type=business`} className="btn-primary shrink-0">
              {t.home.businessCta}
            </Link>
          </div>
        </section>
      )}
      {mainCity && (
        <div className="container-x mt-10">
          <CategoryChips
            categories={boot.categories.filter((c) => c.parent_id !== null).slice(0, 16)}
            hrefFor={(s) => (s ? `/${locale}/explore?category=${s}` : `/${locale}/explore`)}
            locale={locale}
            allLabel={t.common.all}
          />
        </div>
      )}
    </>
  );
}
