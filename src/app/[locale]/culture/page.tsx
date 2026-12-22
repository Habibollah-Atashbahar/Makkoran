import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CoverFallback, Empty } from "@/components/site/cards";
import { getDict, isLocale, type Locale } from "@/i18n";
import { cls, loc } from "@/lib/format";
import { getBootstrap, getCulture } from "@/lib/server-api";

// Depends on the query string, so it is rendered per request; its data still comes from the cache.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: getDict(isLocale(locale) ? locale : "fa").culture.title };
}

export default async function Culture({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ city?: string }> }) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "fa";
  const t = getDict(locale);
  const sp = await searchParams;
  const boot = await getBootstrap();
  const citySlug = sp.city || boot.cities[0]?.slug || "chabahar";
  const data = await getCulture(citySlug);
  if (!data) notFound();
  return (
    <div className="container-x py-10">
      <h1 className="section-title">
        {t.culture.title} — {loc(data.city, "name", locale)}
      </h1>
      <p className="mt-1 text-ink/60">{t.culture.subtitle}</p>
      {boot.cities.length > 1 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {boot.cities.map((c) => (
            <Link key={c.id} href={`/${locale}/culture?city=${c.slug}`} className={cls("chip", c.slug === citySlug && "chip-active")}>
              {loc(c, "name", locale)}
            </Link>
          ))}
        </div>
      )}
      <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {data.items.map((a) => (
          <Link key={a.id} href={`/${locale}/culture/${a.slug}`} className="card group overflow-hidden transition hover:-translate-y-0.5">
            <div className="aspect-[16/9] overflow-hidden bg-sand-200">
              {a.cover_image ? (
                <img src={a.cover_image} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
              ) : (
                <CoverFallback icon="🧵" />
              )}
            </div>
            <div className="p-5">
              <h2 className="text-lg font-extrabold text-sea-900">{loc(a, "title", locale)}</h2>
              <p className="mt-2 line-clamp-3 text-sm leading-7 text-ink/65">{loc(a, "summary", locale)}</p>
              <span className="mt-3 inline-block text-sm font-semibold text-sea-600">{t.culture.readMore} <span className="inline-block ltr:rotate-180">←</span></span>
            </div>
          </Link>
        ))}
      </div>
      {data.items.length === 0 && <Empty text={t.common.noResults} />}
    </div>
  );
}
