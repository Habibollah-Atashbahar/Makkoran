import { AtSign, Bike, Clock, Eye, Globe, type LucideIcon, MapPin, Navigation, Phone, Smartphone, Wallet, Zap } from "lucide-react";
import Link from "next/link";
import MiniMap from "@/components/map/MiniMap";
import { CoverFallback, Stars } from "@/components/site/cards";
import { CatIcon } from "./icons";
import { FavoriteButton, Gallery, PhotoSubmit, Reviews, ShareButton, ViewPing } from "@/components/site/widgets";
import { getDict, type Locale } from "@/i18n";
import { loc, num, price, safeHref, srcSet } from "@/lib/format";
import type { Item, PlaceDetail } from "@/lib/types";


export default function PlaceView({ d, locale }: { d: PlaceDetail; locale: Locale }) {
  const t = getDict(locale);
  const { place: p, category, city, photos, items, reviews } = d;
  const name = loc(p, "name", locale);
  const description = loc(p, "description", locale) || loc(p, "summary", locale);
  const groups = items.reduce<Record<string, Item[]>>((acc, it) => {
    (acc[it.group_name || ""] ??= []).push(it);
    return acc;
  }, {});
  const website = safeHref(p.website);
  const insta = p.instagram ? `https://instagram.com/${p.instagram.replace(/^@/, "")}` : null;
  const isBusiness = category?.is_business ?? false;
  const deliveryText =
    p.delivery_scope === "nearby" ? t.place.deliveryNearby : p.delivery_scope === "city" ? t.place.deliveryCity : t.place.deliveryNone;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": isBusiness ? "LocalBusiness" : "TouristAttraction",
    name,
    description: loc(p, "summary", locale),
    address: loc(p, "address", locale),
    geo: { "@type": "GeoCoordinates", latitude: p.lat, longitude: p.lng },
    ...(p.rating_count > 0 ? { aggregateRating: { "@type": "AggregateRating", ratingValue: p.rating_avg.toFixed(1), reviewCount: p.rating_count } } : {}),
  };

  return (
    <article>
      {p.status === "published" && <ViewPing slug={p.slug} />}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {p.status !== "published" && <div className="bg-sun-100 py-2 text-center text-sm font-semibold text-sun-600">{t.place.notPublished}</div>}
      <div className="relative h-72 overflow-hidden bg-sea-900 sm:h-[26rem]">
        {p.cover_image ? (
          <img src={p.cover_image} srcSet={srcSet(p.cover_image)} sizes="100vw" alt={name} className="h-full w-full object-cover opacity-95" fetchPriority="high" />
        ) : (
          <CoverFallback icon={category?.icon} color={category?.color} />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-sea-900/90 via-sea-900/20 to-transparent" />
        <div className="container-x absolute inset-x-0 bottom-0 pb-8 text-white">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {category && (
              <Link href={`/${locale}/explore?category=${category.slug}`} className="badge bg-white/90 text-ink">
                <CatIcon icon={category.icon} className="h-3.5 w-3.5" /> {loc(category, "name", locale)}
              </Link>
            )}
            {city && <span className="badge bg-white/20 backdrop-blur"><MapPin className="h-3.5 w-3.5" aria-hidden /> {loc(city, "name", locale)}</span>}
            {p.featured && <span className="badge bg-sun-500 text-ink">★ {t.common.featured}</span>}
          </div>
          <h1 className="mt-3 text-3xl font-black sm:text-5xl">{name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-white/85">
            {p.rating_count > 0 && (
              <span className="flex items-center gap-1.5">
                <Stars value={p.rating_avg} /> {num(Number(p.rating_avg.toFixed(1)), locale)} ({num(p.rating_count, locale)} {t.common.reviews})
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <Eye className="h-4 w-4" aria-hidden /> {num(p.view_count, locale)} {t.common.views}
            </span>
          </div>
        </div>
      </div>

      <div className="container-x mt-8 grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-10">
          <div className="flex flex-wrap gap-2">
            <Link href={`/${locale}/map?to=${p.slug}`} className="btn-primary">
              <Navigation className="h-4 w-4" aria-hidden /> {t.common.navigate}
            </Link>
            <FavoriteButton placeId={p.id} />
            <ShareButton title={name} />
          </div>

          {description && (
            <section>
              <h2 className="mb-3 text-xl font-extrabold text-sea-900">{t.place.about}</h2>
              <p className="prose-text">{description}</p>
            </section>
          )}

          {photos.length > 0 && (
            <section>
              <h2 className="mb-4 text-xl font-extrabold text-sea-900">
                {t.place.gallery} <span className="text-base font-normal text-ink/50">({num(photos.length, locale)})</span>
              </h2>
              <Gallery photos={photos} />
            </section>
          )}
          <PhotoSubmit placeId={p.id} compact />

          {items.length > 0 && (
            <section>
              <h2 className="mb-4 text-xl font-extrabold text-sea-900">{t.place.menu}</h2>
              <div className="space-y-6">
                {Object.entries(groups).map(([g, list]) => (
                  <div key={g}>
                    {g && <h3 className="mb-3 font-bold text-sea-600">{g}</h3>}
                    <div className="grid gap-3 sm:grid-cols-2">
                      {list.map((it) => (
                        <div key={it.id} className="card flex gap-3 p-3">
                          {it.image && <img src={it.image} alt="" loading="lazy" className="h-20 w-20 shrink-0 rounded-xl object-cover" />}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-bold">{loc(it, "name", locale)}</span>
                              <span className="shrink-0 text-sm font-semibold text-sea-600">
                                {it.price > 0 ? price(it.price, locale, t.common.toman) : ""}
                              </span>
                            </div>
                            <p className="mt-1 line-clamp-2 text-sm text-ink/60">{loc(it, "description", locale)}</p>
                            {!it.is_available && <span className="badge mt-1 bg-mars-100 text-mars-600">{t.place.unavailable}</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section>
            <h2 className="mb-4 text-xl font-extrabold text-sea-900">{t.place.reviews}</h2>
            <Reviews reviews={reviews} placeId={p.id} withRating />
          </section>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-20 lg:self-start">
          <div className="card space-y-4 p-5 text-sm">
            {loc(p, "address", locale) && (
              <InfoRow icon={MapPin} label={t.common.address}>
                {loc(p, "address", locale)}
              </InfoRow>
            )}
            {p.phone && (
              <InfoRow icon={Phone} label={t.common.phone}>
                <a href={`tel:${p.phone}`} dir="ltr" className="text-sea-600 hover:underline">
                  {p.phone}
                </a>
              </InfoRow>
            )}
            {p.opening_hours && (
              <InfoRow icon={Clock} label={t.common.hours}>
                <span className="whitespace-pre-line">{p.opening_hours}</span>
              </InfoRow>
            )}
            {website && (
              <InfoRow icon={Globe} label={t.common.website}>
                <a href={website} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-sea-600 hover:underline" dir="ltr">
                  {website.replace(/^https:\/\//, "")}
                </a>
              </InfoRow>
            )}
            {insta && (
              <InfoRow icon={AtSign} label={t.common.instagram}>
                <a href={insta} target="_blank" rel="noopener noreferrer nofollow" className="text-sea-600 hover:underline" dir="ltr">
                  @{p.instagram!.replace(/^@/, "")}
                </a>
              </InfoRow>
            )}
            {p.price_level > 0 && (
              <InfoRow icon={Wallet} label={t.place.priceLevel}>
                {"$".repeat(p.price_level)} · {t.business.priceLevels[p.price_level]}
              </InfoRow>
            )}
            {isBusiness && (
              <InfoRow icon={Bike} label={t.place.delivery}>
                <div>{deliveryText}</div>
                {p.has_delivery && p.fast_delivery && <span className="badge mt-1 bg-sun-100 text-sun-600"><Zap className="h-3 w-3" aria-hidden /> {t.place.fastDelivery}</span>}
                {p.has_delivery && (
                  <div className="mt-1 text-ink/60">
                    {t.place.deliveryFee}: {p.delivery_fee > 0 ? price(p.delivery_fee, locale, t.common.toman) : t.common.free}
                  </div>
                )}
                {p.delivery_note && <div className="mt-1 text-ink/60">{p.delivery_note}</div>}
              </InfoRow>
            )}
          </div>
          <div className="card overflow-hidden p-2">
            <MiniMap lat={p.lat} lng={p.lng} icon={category?.icon} color={category?.color} />
            <div className="grid grid-cols-2 gap-2 p-2">
              <Link href={`/${locale}/map?to=${p.slug}`} className="btn-primary btn-sm">
                <Navigation className="h-4 w-4" aria-hidden /> {t.common.navigate}
              </Link>
              <a href={`geo:${p.lat},${p.lng}?q=${p.lat},${p.lng}`} className="btn-outline btn-sm">
                <Smartphone className="h-4 w-4" aria-hidden /> {t.place.openInMaps}
              </a>
            </div>
          </div>
        </aside>
      </div>
    </article>
  );
}

function InfoRow({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-1 h-5 w-5 shrink-0 text-sea-500" strokeWidth={1.75} aria-hidden />
      <div className="min-w-0">
        <div className="text-xs text-ink/50">{label}</div>
        <div className="mt-0.5 leading-6 text-ink/85">{children}</div>
      </div>
    </div>
  );
}
