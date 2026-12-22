"use client";

import { Camera, Heart, Share2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import LocationPicker from "@/components/map/LocationPicker";
import { useApp, useAuth, useErrorText } from "@/components/providers";
import { api, upload } from "@/lib/client-api";
import { cls, date, loc } from "@/lib/format";
import type { Photo, PlaceCard, PublicReview } from "@/lib/types";
import { Stars } from "./cards";

export function FavoriteButton({ placeId }: { placeId: number }) {
  const { t, locale } = useApp();
  const { user } = useAuth();
  const router = useRouter();
  const [fav, setFav] = useState(false);
  useEffect(() => {
    if (!user) return;
    api<{ items: PlaceCard[] }>("/api/me/favorites")
      .then((r) => setFav(r.items.some((p) => p.id === placeId)))
      .catch(() => {});
  }, [user, placeId]);
  return (
    <button
      className={cls("btn-outline", fav && "border-mars-500 text-mars-600")}
      onClick={async () => {
        if (!user) return router.push(`/${locale}/login`);
        try {
          await api(`/api/me/favorites/${placeId}`, fav ? "DELETE" : "POST");
          setFav(!fav);
        } catch {}
      }}
    >
      <Heart className={cls("h-4 w-4", fav && "fill-current")} aria-hidden /> {fav ? t.place.removeFavorite : t.place.addFavorite}
    </button>
  );
}

export function Gallery({ photos }: { photos: Photo[] }) {
  const { t, locale } = useApp();
  const kinds = Array.from(new Set(photos.map((p) => p.kind)));
  const [kind, setKind] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const list = kind ? photos.filter((p) => p.kind === kind) : photos;
  const kindLabel = (k: string) => (t.place.kinds as Record<string, string>)[k] ?? k;

  const count = list.length;
  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowLeft") setOpen((i) => (i === null ? null : (i + 1) % count));
      if (e.key === "ArrowRight") setOpen((i) => (i === null ? null : (i - 1 + count) % count));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, count]);

  if (!photos.length) return null;
  const cur = open !== null ? list[open] : null;
  return (
    <div>
      {kinds.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2">
          <button className={cls("chip", !kind && "chip-active")} onClick={() => setKind(null)}>
            {t.common.all}
          </button>
          {kinds.map((k) => (
            <button key={k} className={cls("chip", kind === k && "chip-active")} onClick={() => setKind(k)}>
              {kindLabel(k)}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {list.map((p, i) => (
          <button key={p.id} onClick={() => setOpen(i)} className="group relative aspect-square overflow-hidden rounded-2xl bg-sand-200">
            <img src={p.thumb_url} alt={loc(p, "title", locale)} loading="lazy" decoding="async" className="h-full w-full object-cover transition group-hover:scale-105" />
            {loc(p, "title", locale) && (
              <span className="absolute inset-x-0 bottom-0 line-clamp-1 bg-gradient-to-t from-black/70 to-transparent p-2 pt-6 text-start text-xs text-white">
                {loc(p, "title", locale)}
              </span>
            )}
          </button>
        ))}
      </div>
      {cur && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-4" role="dialog" aria-modal onClick={() => setOpen(null)}>
          <div className="relative max-h-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
            <img src={cur.url} alt={loc(cur, "title", locale)} className="max-h-[80vh] w-auto rounded-xl object-contain" />
            <div className="mt-3 flex items-center justify-between gap-3 text-white">
              <div>
                <div className="font-bold">{loc(cur, "title", locale)}</div>
                <div className="text-sm opacity-75">{loc(cur, "caption", locale)}</div>
              </div>
              <Link href={`/${locale}/photos/${cur.id}`} className="btn-sun btn-sm shrink-0">
                {t.photos.comments}
              </Link>
            </div>
            <button className="absolute -top-3 -end-3 grid h-9 w-9 place-items-center rounded-full bg-white text-ink" onClick={() => setOpen(null)} aria-label={t.common.close}>
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Reviews({
  reviews,
  placeId,
  photoId,
  withRating,
}: {
  reviews: PublicReview[];
  placeId?: number;
  photoId?: number;
  withRating?: boolean;
}) {
  const { t, locale } = useApp();
  const { user } = useAuth();
  const errText = useErrorText();
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ pending: boolean }>("/api/reviews", "POST", {
        place_id: placeId,
        photo_id: photoId,
        rating: withRating ? rating : undefined,
        body,
      });
      setBody("");
      setMsg({ ok: true, text: r.pending ? (photoId ? t.photos.commentPending : t.place.reviewPending) : t.place.reviewDone });
      if (!r.pending) router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: errText(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {user ? (
        <form onSubmit={submit} className="card space-y-3 p-5">
          <div className="font-bold text-sea-900">{photoId ? t.photos.comments : t.place.writeReview}</div>
          {withRating && (
            <div className="flex items-center gap-3">
              <span className="text-sm text-ink/70">{t.place.yourRating}:</span>
              <div className="flex flex-row-reverse justify-end" dir="ltr">
                {[5, 4, 3, 2, 1].map((n) => (
                  <button
                    type="button"
                    key={n}
                    onClick={() => setRating(n)}
                    className={cls("px-0.5 text-2xl transition", n <= rating ? "text-sun-500" : "text-sand-300")}
                    aria-label={`${n}`}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>
          )}
          <textarea
            className="field min-h-24"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={photoId ? t.photos.writeComment : t.place.reviewPlaceholder}
            required
            minLength={2}
            maxLength={2000}
          />
          <div className="flex items-center gap-3">
            <button className="btn-primary" disabled={busy || body.trim().length < 2}>
              {photoId ? t.photos.sendComment : t.place.send}
            </button>
            {msg && <span className={cls("text-sm", msg.ok ? "text-sea-600" : "text-mars-600")}>{msg.text}</span>}
          </div>
        </form>
      ) : (
        <Link href={`/${locale}/login`} className="btn-outline">
          {t.place.loginToReview}
        </Link>
      )}
      {reviews.length === 0 ? (
        <p className="text-ink/60">{photoId ? t.photos.noComments : t.place.noReviews}</p>
      ) : (
        <ul className="space-y-3">
          {reviews.map((r) => (
            <li key={r.id} className="card p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="grid h-9 w-9 place-items-center overflow-hidden rounded-full bg-sand-200 font-bold text-sea-700">
                    {r.user_avatar ? <img src={r.user_avatar} alt="" className="h-full w-full object-cover" /> : r.user_name.slice(0, 1)}
                  </span>
                  <div>
                    <div className="text-sm font-bold">{r.user_name}</div>
                    <div className="text-xs text-ink/50">{date(r.created_at, locale)}</div>
                  </div>
                </div>
                {r.rating ? <Stars value={r.rating} /> : null}
              </div>
              <p className="mt-3 text-sm leading-7 whitespace-pre-line text-ink/80">{r.body}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Logged-in users can send photos (place photo or general city photo). */
export function PhotoSubmit({ placeId, cityId, compact }: { placeId?: number; cityId?: number; compact?: boolean }) {
  const { t, locale, boot } = useApp();
  const { user } = useAuth();
  const errText = useErrorText();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [city, setCity] = useState<number | undefined>(cityId ?? boot.cities[0]?.id);
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!user) {
    return compact ? null : (
      <Link href={`/${locale}/login`} className="btn-outline">
        <Camera className="h-4 w-4" aria-hidden /> {t.photos.upload}
      </Link>
    );
  }
  if (!open) {
    return (
      <button className="btn-outline" onClick={() => setOpen(true)}>
        <Camera className="h-4 w-4" aria-hidden /> {placeId ? t.place.addPhoto : t.photos.upload}
      </button>
    );
  }
  return (
    <form
      className="card space-y-4 p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!file) return;
        setBusy(true);
        setMsg(null);
        try {
          const r = await upload<{ pending: boolean }>("/api/photos", file, {
            place_id: placeId,
            city_id: placeId ? undefined : city,
            title_fa: locale === "fa" ? title : undefined,
            title_en: locale === "en" ? title : undefined,
            caption_fa: locale === "fa" ? caption : undefined,
            caption_en: locale === "en" ? caption : undefined,
            lat: pos?.lat,
            lng: pos?.lng,
          });
          setMsg({ ok: true, text: r.pending ? t.photos.uploadPending : t.photos.uploadDone });
          setFile(null);
          setTitle("");
          setCaption("");
        } catch (err) {
          setMsg({ ok: false, text: errText(err) });
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="font-bold text-sea-900">{t.photos.uploadTitle}</div>
      <input type="file" accept="image/jpeg,image/png,image/webp" className="field" onChange={(e) => setFile(e.target.files?.[0] ?? null)} required />
      <div className="grid gap-3 sm:grid-cols-2">
        <input className="field" placeholder={t.photos.titleLabel} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
        {!placeId && (
          <select className="field" value={city} onChange={(e) => setCity(Number(e.target.value))}>
            {boot.cities.map((c) => (
              <option key={c.id} value={c.id}>
                {loc(c, "name", locale)}
              </option>
            ))}
          </select>
        )}
      </div>
      <textarea className="field" placeholder={t.photos.captionLabel} value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={2000} />
      {!placeId && (
        <div>
          <div className="label">{t.photos.pickLocation}</div>
          <LocationPicker lat={pos?.lat} lng={pos?.lng} onChange={(lat, lng) => setPos({ lat, lng })} className="h-56" />
        </div>
      )}
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={busy || !file}>
          {busy ? t.common.uploading : t.common.upload}
        </button>
        <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
          {t.common.cancel}
        </button>
        {msg && <span className={cls("text-sm", msg.ok ? "text-sea-600" : "text-mars-600")}>{msg.text}</span>}
      </div>
    </form>
  );
}

export function ShareButton({ title }: { title: string }) {
  const { t } = useApp();
  const [done, setDone] = useState(false);
  return (
    <button
      className="btn-outline"
      onClick={async () => {
        const url = window.location.href;
        try {
          if (navigator.share) await navigator.share({ title, url });
          else {
            await navigator.clipboard.writeText(url);
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          }
        } catch {}
      }}
    >
      <Share2 className="h-4 w-4" aria-hidden /> {done ? t.common.copied : t.common.share}
    </button>
  );
}

/** Counts a visit without making the (cached) page dynamic. */
export function ViewPing({ slug }: { slug: string }) {
  useEffect(() => {
    const id = setTimeout(() => void fetch(`/api/places/${encodeURIComponent(slug)}/view`, { method: "POST", keepalive: true }).catch(() => {}), 1500);
    return () => clearTimeout(id);
  }, [slug]);
  return null;
}
