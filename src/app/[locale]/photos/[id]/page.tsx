import type { Metadata } from "next";
import { Expand, Navigation } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import MiniMap from "@/components/map/MiniMap";
import { Reviews, ShareButton } from "@/components/site/widgets";
import { getDict, isLocale, type Locale } from "@/i18n";
import { date, loc } from "@/lib/format";
import { getPhoto } from "@/lib/server-api";


export const generateStaticParams = () => [];

export async function generateMetadata({ params }: { params: Promise<{ locale: string; id: string }> }): Promise<Metadata> {
  const { locale: l, id } = await params;
  const d = await getPhoto(id);
  if (!d) return {};
  const locale: Locale = isLocale(l) ? l : "fa";
  return { title: loc(d.photo, "title", locale), openGraph: { images: [d.photo.url] } };
}

export default async function PhotoPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale: l, id } = await params;
  const locale: Locale = isLocale(l) ? l : "fa";
  const t = getDict(locale);
  const d = await getPhoto(id);
  if (!d) notFound();
  const { photo: ph, comments } = d;
  const title = loc(ph, "title", locale);
  return (
    <div className="container-x py-8">
      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0">
          <div className="overflow-hidden rounded-3xl bg-sea-900">
            <img src={ph.url} alt={title} className="mx-auto max-h-[75vh] w-auto object-contain" fetchPriority="high" />
          </div>
          <h1 className="mt-5 text-2xl font-black text-sea-900 sm:text-3xl">{title}</h1>
          {loc(ph, "caption", locale) && <p className="prose-text mt-3">{loc(ph, "caption", locale)}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <ShareButton title={title} />
            <a href={ph.url} target="_blank" rel="noopener" className="btn-outline">
              <Expand className="h-4 w-4" aria-hidden /> {t.common.open}
            </a>
          </div>
          <section className="mt-10">
            <h2 className="mb-4 text-xl font-extrabold text-sea-900">{t.photos.comments}</h2>
            <Reviews reviews={comments} photoId={ph.id} />
          </section>
        </div>
        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="card space-y-3 p-5 text-sm">
            <div>
              <div className="text-xs text-ink/50">{t.common.address}</div>
              <div className="mt-1">{loc(ph, "address", locale) || loc(ph, "city", locale)}</div>
            </div>
            {ph.place_slug && (
              <div>
                <div className="text-xs text-ink/50">{t.photos.place}</div>
                <Link href={`/${locale}/places/${ph.place_slug}`} className="mt-1 inline-block font-bold text-sea-600 hover:underline">
                  {locale === "en" ? ph.place_name_en || ph.place_name_fa : ph.place_name_fa}
                </Link>
              </div>
            )}
            <div>
              <div className="text-xs text-ink/50">{t.common.date}</div>
              <div className="mt-1">{date(ph.created_at, locale)}</div>
            </div>
          </div>
          {ph.lat !== null && ph.lng !== null && (
            <div className="card overflow-hidden p-2">
              <MiniMap lat={ph.lat} lng={ph.lng} icon="📷" color="#2c7a96" />
              <div className="p-2">
                <Link
                  href={ph.place_slug ? `/${locale}/map?to=${ph.place_slug}` : `/${locale}/map?lat=${ph.lat}&lng=${ph.lng}`}
                  className="btn-primary btn-sm w-full"
                >
                  <Navigation className="h-4 w-4" aria-hidden /> {t.common.navigate}
                </Link>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
