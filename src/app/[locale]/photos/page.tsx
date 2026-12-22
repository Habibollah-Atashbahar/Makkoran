import type { Metadata } from "next";
import Link from "next/link";
import { Empty, Pagination, PhotoTile } from "@/components/site/cards";
import { PhotoSubmit } from "@/components/site/widgets";
import { getDict, isLocale, type Locale } from "@/i18n";
import { cls, loc } from "@/lib/format";
import { getBootstrap, getPhotos } from "@/lib/server-api";

// Depends on the query string, so it is rendered per request; its data still comes from the cache.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: getDict(isLocale(locale) ? locale : "fa").photos.title };
}

export default async function Photos({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ city?: string; page?: string }> }) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "fa";
  const t = getDict(locale);
  const sp = await searchParams;
  const boot = await getBootstrap();
  const q = new URLSearchParams();
  if (sp.city) q.set("city", sp.city);
  if (sp.page) q.set("page", sp.page);
  q.set("per_page", "36");
  const data = await getPhotos(Object.fromEntries(q));
  const href = (o: { city?: string; page?: number }) => {
    const u = new URLSearchParams();
    const c = "city" in o ? o.city : sp.city;
    if (c) u.set("city", c);
    if (o.page && o.page > 1) u.set("page", String(o.page));
    return `/${locale}/photos${u.size ? `?${u}` : ""}`;
  };
  return (
    <div className="container-x py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="section-title">{t.photos.title}</h1>
          <p className="mt-1 text-ink/60">{t.photos.subtitle}</p>
        </div>
      </div>
      {boot.cities.length > 1 && (
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href={href({ city: undefined })} className={cls("chip", !sp.city && "chip-active")}>
            {t.common.all}
          </Link>
          {boot.cities.map((c) => (
            <Link key={c.id} href={href({ city: c.slug })} className={cls("chip", sp.city === c.slug && "chip-active")}>
              {loc(c, "name", locale)}
            </Link>
          ))}
        </div>
      )}
      <div className="mt-5">
        <PhotoSubmit cityId={boot.cities.find((c) => c.slug === sp.city)?.id} />
      </div>
      <div className="mt-6">
        {data && data.items.length > 0 ? (
          <div className="columns-2 gap-4 sm:columns-3 lg:columns-4 [&>*]:mb-4 [&>*]:break-inside-avoid">
            {data.items.map((ph) => (
              <PhotoTile key={ph.id} ph={ph} locale={locale} />
            ))}
          </div>
        ) : (
          <Empty text={t.common.noResults} />
        )}
      </div>
      {data && <Pagination page={data.page} pages={data.pages} t={t} hrefFor={(p) => href({ page: p })} />}
    </div>
  );
}
