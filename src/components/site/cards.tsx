import { Bike, MapPin, MessageCircle, Star, Waves } from "lucide-react";
import Link from "next/link";
import type { Dict, Locale } from "@/i18n";
import { cls, loc, num, thumb } from "@/lib/format";
import { CatIcon } from "./icons";
import type { Category, PhotoCard, PlaceCard } from "@/lib/types";

export function Stars({ value, size = "sm" }: { value: number; size?: "sm" | "lg" }) {
  const full = Math.round(value);
  return (
    <span className={cls("inline-flex text-sun-500", size === "lg" ? "text-xl" : "text-sm")} aria-label={`${value.toFixed(1)} / 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= full ? "" : "text-sand-300"}>
          ★
        </span>
      ))}
    </span>
  );
}

/** Placeholder art (sea, sun, mountains) for items without an image. */
export function CoverFallback({ icon, color }: { icon?: string; color?: string }) {
  return (
    <div className="relative grid h-full w-full place-items-center overflow-hidden" style={{ background: `linear-gradient(180deg, ${color ?? "#7ec4db"} 0%, #dcf0f6 100%)` }}>
      <svg viewBox="0 0 200 60" className="absolute bottom-0 h-16 w-full" preserveAspectRatio="none" aria-hidden>
        <path d="M0 30 Q25 22 50 30 T100 30 T150 30 T200 30 V60 H0Z" fill="#f3f5f4" opacity=".85" />
        <path d="M0 44 Q25 38 50 44 T100 44 T150 44 T200 44 V60 H0Z" fill="#e8d4a2" />
      </svg>
      <span className="relative text-white drop-shadow">
        <CatIcon icon={icon} className="h-12 w-12" />
      </span>
    </div>
  );
}

export function PlaceCardView({ p, locale, t }: { p: PlaceCard; locale: Locale; t: Dict }) {
  return (
    <Link href={`/${locale}/places/${p.slug}`} className="group card flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-xl">
      <div className="relative aspect-[4/3] overflow-hidden bg-sand-200">
        {p.cover_image ? (
          <img src={thumb(p.cover_image)} width={640} height={480} alt={loc(p, "name", locale)} loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <CoverFallback icon={p.category_icon} color={p.category_color} />
        )}
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <span className="badge bg-white/90 text-ink shadow-sm backdrop-blur">
            <CatIcon icon={p.category_icon} className="h-3.5 w-3.5" /> {loc(p, "category", locale)}
          </span>
          {p.featured && <span className="badge bg-sun-500 text-ink shadow-sm"><Star className="h-3 w-3 fill-current" aria-hidden /> {t.common.featured}</span>}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="line-clamp-1 text-base font-bold text-sea-900 group-hover:text-sea-600">{loc(p, "name", locale)}</h3>
        <p className="line-clamp-2 text-sm leading-6 text-ink/65">{loc(p, "summary", locale) || loc(p, "address", locale)}</p>
        <div className="mt-auto flex items-center justify-between pt-2 text-xs text-ink/60">
          <span className="flex items-center gap-1">
            {p.rating_count > 0 ? (
              <>
                <Stars value={p.rating_avg} /> <span>({num(p.rating_count, locale)})</span>
              </>
            ) : (
              <>
                <MapPin className="h-3.5 w-3.5" aria-hidden /> {loc(p, "city", locale)}
              </>
            )}
          </span>
          {p.has_delivery && <span className="badge bg-sea-50 text-sea-700"><Bike className="h-3.5 w-3.5" aria-hidden /> {p.fast_delivery ? t.place.fastDelivery : t.common.yesDelivery}</span>}
        </div>
      </div>
    </Link>
  );
}

export function PhotoTile({ ph, locale }: { ph: PhotoCard; locale: Locale }) {
  return (
    <Link href={`/${locale}/photos/${ph.id}`} className="group relative block overflow-hidden rounded-2xl bg-sand-200">
      <img
        src={ph.thumb_url}
        alt={loc(ph, "title", locale)}
        loading="lazy"
        decoding="async"
        width={ph.width}
        height={ph.height}
        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        style={{ aspectRatio: ph.width && ph.height ? `${ph.width}/${ph.height}` : "4/3", backgroundImage: ph.blur ? `url(${ph.blur})` : undefined, backgroundSize: "cover" }}
      />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-sea-900/85 to-transparent p-3 pt-10 text-white">
        <div className="line-clamp-1 text-sm font-bold">{loc(ph, "title", locale)}</div>
        <div className="line-clamp-1 text-xs opacity-80">{loc(ph, "address", locale) || loc(ph, "city", locale)}</div>
        {ph.comment_count > 0 && (
          <div className="mt-1 flex items-center gap-1 text-xs opacity-90">
            <MessageCircle className="h-3.5 w-3.5" aria-hidden /> {num(ph.comment_count, locale)}
          </div>
        )}
      </div>
    </Link>
  );
}

export function CategoryChips({
  categories,
  active,
  hrefFor,
  locale,
  allLabel,
}: {
  categories: Category[];
  active?: string;
  hrefFor: (slug?: string) => string;
  locale: Locale;
  allLabel: string;
}) {
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
      <Link href={hrefFor(undefined)} className={cls("chip", !active && "chip-active")}>
        {allLabel}
      </Link>
      {categories.map((c) => (
        <Link key={c.id} href={hrefFor(c.slug)} className={cls("chip", active === c.slug && "chip-active")}>
          <CatIcon icon={c.icon} />
          {loc(c, "name", locale)}
        </Link>
      ))}
    </div>
  );
}

export function Pagination({ page, pages, hrefFor, t }: { page: number; pages: number; hrefFor: (p: number) => string; t: Dict }) {
  if (pages <= 1) return null;
  return (
    <nav className="mt-10 flex items-center justify-center gap-3" aria-label="pagination">
      {page > 1 && (
        <Link className="btn-outline btn-sm" href={hrefFor(page - 1)}>
          {t.common.prev}
        </Link>
      )}
      <span className="text-sm text-ink/60">
        {page} / {pages}
      </span>
      {page < pages && (
        <Link className="btn-outline btn-sm" href={hrefFor(page + 1)}>
          {t.common.next}
        </Link>
      )}
    </nav>
  );
}

export function SectionHeader({ title, href, linkLabel }: { title: string; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <h2 className="section-title">{title}</h2>
      {href && (
        <Link href={href} className="text-sm font-semibold text-sea-600 hover:text-sea-700">
          {linkLabel} <span className="inline-block ltr:rotate-180">←</span>
        </Link>
      )}
    </div>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <div className="card grid place-items-center gap-2 px-6 py-14 text-center text-ink/60">
      <Waves className="h-10 w-10 text-sea-300" aria-hidden />
      <p>{text}</p>
    </div>
  );
}
