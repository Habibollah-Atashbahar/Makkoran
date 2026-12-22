import type { Metadata } from "next";
import { Bike } from "lucide-react";
import Link from "next/link";
import { CategoryChips, Empty, Pagination, PlaceCardView } from "@/components/site/cards";
import SearchBox from "@/components/site/SearchBox";
import { getDict, isLocale, type Locale } from "@/i18n";
import { cls, loc, num } from "@/lib/format";
import { getBootstrap, getPlaces } from "@/lib/server-api";

type SP = { city?: string; category?: string; q?: string; delivery?: string; sort?: string; page?: string };

// Depends on the query string, so it is rendered per request; its data still comes from the cache.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: getDict(isLocale(locale) ? locale : "fa").explore.title };
}

export default async function Explore({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SP> }) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "fa";
  const t = getDict(locale);
  const sp = await searchParams;
  const boot = await getBootstrap();

  const clean = (o: SP) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(o)) if (v) u.set(k, String(v));
    return u.toString();
  };
  const base: SP = { city: sp.city, category: sp.category, q: sp.q, delivery: sp.delivery, sort: sp.sort };
  const href = (o: Partial<SP>) => `/${locale}/explore?${clean({ ...base, page: undefined, ...o })}`;
  const apiQuery = clean({ ...base, delivery: sp.delivery === "1" ? "true" : undefined, page: sp.page }) + "&per_page=24";
  const data = await getPlaces(Object.fromEntries(new URLSearchParams(apiQuery)));

  const top = boot.categories.filter((c) => c.parent_id === null);
  const activeCat = boot.categories.find((c) => c.slug === sp.category);
  const parentId = activeCat ? (activeCat.parent_id ?? activeCat.id) : null;
  const subs = parentId ? boot.categories.filter((c) => c.parent_id === parentId) : [];
  const activeTop = activeCat ? (activeCat.parent_id ? boot.categories.find((c) => c.id === activeCat.parent_id)?.slug : activeCat.slug) : undefined;
  const sorts: [string | undefined, string][] = [
    [undefined, t.explore.sortDefault],
    ["rating", t.explore.sortRating],
    ["popular", t.explore.sortPopular],
    ["newest", t.explore.sortNewest],
  ];

  return (
    <div className="container-x py-10">
      <h1 className="section-title">{activeCat ? loc(activeCat, "name", locale) : t.explore.title}</h1>
      <p className="mt-1 text-ink/60">{t.explore.subtitle}</p>
      <div className="mt-6 max-w-2xl">
        <SearchBox initial={sp.q ?? ""} extra={Object.fromEntries(Object.entries({ city: sp.city, category: sp.category }).filter(([, v]) => v)) as Record<string, string>} />
      </div>

      <div className="mt-6 space-y-3">
        <CategoryChips categories={top} active={activeTop} hrefFor={(s) => href({ category: s })} locale={locale} allLabel={t.common.all} />
        {subs.length > 0 && (
          <CategoryChips
            categories={subs}
            active={activeCat?.parent_id ? activeCat.slug : undefined}
            hrefFor={(s) => href({ category: s ?? boot.categories.find((c) => c.id === parentId)?.slug })}
            locale={locale}
            allLabel={t.common.all}
          />
        )}
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {boot.cities.length > 1 && (
            <>
              <Link href={href({ city: undefined })} className={cls("chip", !sp.city && "chip-active")}>
                {t.explore.allCities}
              </Link>
              {boot.cities.map((c) => (
                <Link key={c.id} href={href({ city: c.slug })} className={cls("chip", sp.city === c.slug && "chip-active")}>
                  {loc(c, "name", locale)}
                </Link>
              ))}
              <span className="mx-1 h-5 w-px bg-sand-300" />
            </>
          )}
          <Link href={href({ delivery: sp.delivery === "1" ? undefined : "1" })} className={cls("chip", sp.delivery === "1" && "chip-active")}>
            <Bike className="h-4 w-4" aria-hidden /> {t.explore.deliveryOnly}
          </Link>
          <span className="mx-1 h-5 w-px bg-sand-300" />
          {sorts.map(([k, label]) => (
            <Link key={label} href={href({ sort: k })} className={cls("chip", sp.sort === k && "chip-active")}>
              {label}
            </Link>
          ))}
        </div>
      </div>

      <p className="mt-6 text-sm text-ink/60">
        {num(data?.total ?? 0, locale)} {t.explore.results}
      </p>
      {data && data.items.length > 0 ? (
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {data.items.map((p) => (
            <PlaceCardView key={p.id} p={p} locale={locale} t={t} />
          ))}
        </div>
      ) : (
        <div className="mt-4">
          <Empty text={t.common.noResults} />
        </div>
      )}
      {data && (
        <Pagination page={data.page} pages={data.pages} t={t} hrefFor={(p) => `/${locale}/explore?${clean({ ...base, page: String(p) })}`} />
      )}
    </div>
  );
}
