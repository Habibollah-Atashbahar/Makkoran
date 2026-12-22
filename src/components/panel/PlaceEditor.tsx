"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import LocationPicker from "@/components/map/LocationPicker";
import { useApp, useErrorText } from "@/components/providers";
import { api, upload } from "@/lib/client-api";
import { cls, date, loc, num, price } from "@/lib/format";
import type { Item, Photo, Place, Plan, PublicReview } from "@/lib/types";
import { ImageField, Notice, Spinner, StatusBadge, Tabs, useLoad } from "./ui";

type Mode = "business" | "admin";
type Form = Record<string, unknown>;

const EMPTY: Form = {
  name_fa: "",
  name_en: "",
  summary_fa: "",
  summary_en: "",
  description_fa: "",
  description_en: "",
  address_fa: "",
  address_en: "",
  phone: "",
  website: "",
  instagram: "",
  opening_hours: "",
  price_level: 0,
  has_delivery: false,
  delivery_scope: "none",
  fast_delivery: false,
  delivery_fee: 0,
  delivery_note: "",
  lat: null,
  lng: null,
};

/** Create / edit form for a place (business owners and super admin). */
export function PlaceForm({ mode, place, onSaved }: { mode: Mode; place?: Place & { owner_phone?: string }; onSaved: (p: Place) => void }) {
  const { t, locale, boot } = useApp();
  const errText = useErrorText();
  const cats = mode === "admin" ? boot.categories : boot.categories.filter((c) => c.is_business);
  const [f, setF] = useState<Form>(() =>
    place
      ? { ...EMPTY, ...place, phone: place.phone ?? "", website: place.website ?? "", instagram: place.instagram ?? "", featured_until: place.featured_until?.slice(0, 10) ?? "" }
      : { ...EMPTY, category_id: cats[0]?.id, city_id: boot.cities[0]?.id, status: "published", is_featured: false, owner_phone: "" },
  );
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setOk("");
    if (typeof f.lat !== "number" || typeof f.lng !== "number") {
      setErr(t.admin.pickLocation);
      return;
    }
    const keys = [
      "name_fa", "name_en", "summary_fa", "summary_en", "description_fa", "description_en", "address_fa", "address_en",
      "phone", "website", "instagram", "opening_hours", "delivery_note", "delivery_scope",
    ];
    const body: Form = {};
    for (const k of keys) body[k] = f[k] ?? "";
    Object.assign(body, {
      lat: f.lat,
      lng: f.lng,
      category_id: Number(f.category_id),
      city_id: Number(f.city_id),
      price_level: Number(f.price_level) || 0,
      delivery_fee: Number(f.delivery_fee) || 0,
      has_delivery: Boolean(f.has_delivery),
      fast_delivery: Boolean(f.fast_delivery),
    });
    if (typeof body.website === "string" && body.website && !body.website.startsWith("https://")) body.website = `https://${body.website.replace(/^http:\/\//, "")}`;
    if (mode === "admin") {
      Object.assign(body, {
        status: f.status,
        is_featured: Boolean(f.is_featured),
        featured_until: f.featured_until ? new Date(String(f.featured_until)).toISOString() : "",
        owner_phone: f.owner_phone ?? "",
      });
      if (f.slug) body.slug = f.slug;
    }
    setBusy(true);
    try {
      const base = mode === "admin" ? "/api/admin/places" : "/api/business/places";
      const r = place ? await api<{ place?: Place; item?: Place }>(`${base}/${place.id}`, "PUT", body) : await api<{ place?: Place; item?: Place }>(base, "POST", body);
      const saved = (r.place ?? r.item) as Place;
      setOk(t.common.saved);
      onSaved(saved);
    } catch (e2) {
      setErr(errText(e2));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <h3 className="font-extrabold text-sea-900 sm:col-span-2">{t.business.info}</h3>
        <div>
          <label className="label">{t.auth.businessName} *</label>
          <input className="field" value={String(f.name_fa ?? "")} onChange={set("name_fa")} required maxLength={160} />
        </div>
        <div>
          <label className="label">{t.auth.businessNameEn}</label>
          <input className="field" dir="ltr" value={String(f.name_en ?? "")} onChange={set("name_en")} maxLength={160} />
        </div>
        <div>
          <label className="label">{t.common.category}</label>
          <select className="field" value={String(f.category_id ?? "")} onChange={set("category_id")}>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.icon} {c.parent_id ? `${loc(boot.categories.find((x) => x.id === c.parent_id), "name", locale)} › ` : ""}
                {loc(c, "name", locale)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">{t.common.city}</label>
          <select className="field" value={String(f.city_id ?? "")} onChange={set("city_id")}>
            {boot.cities.map((c) => (
              <option key={c.id} value={c.id}>
                {loc(c, "name", locale)}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label">خلاصه / Summary (FA)</label>
          <input className="field" value={String(f.summary_fa ?? "")} onChange={set("summary_fa")} maxLength={300} />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Summary (EN)</label>
          <input className="field" dir="ltr" value={String(f.summary_en ?? "")} onChange={set("summary_en")} maxLength={300} />
        </div>
        <div className="sm:col-span-2">
          <label className="label">توضیحات کامل (FA)</label>
          <textarea className="field min-h-32" value={String(f.description_fa ?? "")} onChange={set("description_fa")} maxLength={20000} />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Description (EN)</label>
          <textarea className="field min-h-32" dir="ltr" value={String(f.description_en ?? "")} onChange={set("description_en")} maxLength={20000} />
        </div>
        <div>
          <label className="label">{t.common.phone}</label>
          <input className="field" dir="ltr" value={String(f.phone ?? "")} onChange={set("phone")} maxLength={40} />
        </div>
        <div>
          <label className="label">{t.common.website}</label>
          <input className="field" dir="ltr" value={String(f.website ?? "")} onChange={set("website")} placeholder="https://" maxLength={255} />
        </div>
        <div>
          <label className="label">{t.common.instagram}</label>
          <input className="field" dir="ltr" value={String(f.instagram ?? "")} onChange={set("instagram")} placeholder="@" maxLength={120} />
        </div>
        <div>
          <label className="label">{t.place.priceLevel}</label>
          <select className="field" value={String(f.price_level ?? 0)} onChange={set("price_level")}>
            {t.business.priceLevels.map((label, i) => (
              <option key={i} value={i}>
                {i > 0 ? "$".repeat(i) + " · " : ""}
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label">{t.common.hours}</label>
          <textarea className="field" value={String(f.opening_hours ?? "")} onChange={set("opening_hours")} maxLength={1000} placeholder="شنبه تا پنجشنبه ۹ تا ۲۳" />
        </div>
      </section>

      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <h3 className="font-extrabold text-sea-900 sm:col-span-2">{t.business.location}</h3>
        <div>
          <label className="label">{t.common.address} (FA)</label>
          <input className="field" value={String(f.address_fa ?? "")} onChange={set("address_fa")} maxLength={500} />
        </div>
        <div>
          <label className="label">Address (EN)</label>
          <input className="field" dir="ltr" value={String(f.address_en ?? "")} onChange={set("address_en")} maxLength={500} />
        </div>
        <div className="sm:col-span-2">
          <LocationPicker lat={f.lat as number | null} lng={f.lng as number | null} onChange={(lat, lng) => setF((p) => ({ ...p, lat, lng }))} />
        </div>
      </section>

      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <h3 className="font-extrabold text-sea-900 sm:col-span-2">🛵 {t.business.delivery}</h3>
        <label className="flex items-center gap-2 text-sm font-semibold sm:col-span-2">
          <input type="checkbox" checked={Boolean(f.has_delivery)} onChange={(e) => setF({ ...f, has_delivery: e.target.checked, delivery_scope: e.target.checked ? "city" : "none" })} />
          {t.auth.hasDelivery}
        </label>
        {Boolean(f.has_delivery) && (
          <>
            <div>
              <label className="label">{t.auth.deliveryScope}</label>
              <select className="field" value={String(f.delivery_scope)} onChange={set("delivery_scope")}>
                <option value="city">{t.place.deliveryCity}</option>
                <option value="nearby">{t.place.deliveryNearby}</option>
              </select>
            </div>
            <div>
              <label className="label">{t.place.deliveryFee} ({t.common.toman})</label>
              <input className="field" dir="ltr" type="number" min={0} value={String(f.delivery_fee ?? 0)} onChange={set("delivery_fee")} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={Boolean(f.fast_delivery)} onChange={(e) => setF({ ...f, fast_delivery: e.target.checked })} />⚡ {t.auth.fastDelivery}
            </label>
            <div className="sm:col-span-2">
              <input className="field" value={String(f.delivery_note ?? "")} onChange={set("delivery_note")} maxLength={500} placeholder="…" />
            </div>
          </>
        )}
      </section>

      {mode === "admin" && (
        <section className="card grid gap-4 border-s-4 border-sea-300 p-5 sm:grid-cols-2">
          <h3 className="font-extrabold text-sea-600 sm:col-span-2">{t.admin.title}</h3>
          <div>
            <label className="label">{t.common.status}</label>
            <select className="field" value={String(f.status)} onChange={set("status")}>
              {["published", "pending", "rejected", "hidden"].map((s) => (
                <option key={s} value={s}>
                  {(t.common as Record<string, string>)[s]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">{t.admin.owner}</label>
            <input className="field" dir="ltr" value={String(f.owner_phone ?? "")} onChange={set("owner_phone")} placeholder="09xxxxxxxxx" />
          </div>
          <div>
            <label className="label">Slug</label>
            <input className="field" dir="ltr" value={String(f.slug ?? "")} onChange={set("slug")} placeholder="auto" />
          </div>
          <div>
            <label className="label">{t.business.featuredUntil}</label>
            <input className="field" dir="ltr" type="date" value={String(f.featured_until ?? "")} onChange={set("featured_until")} />
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={Boolean(f.is_featured)} onChange={(e) => setF({ ...f, is_featured: e.target.checked })} />★ {t.common.featured}
          </label>
        </section>
      )}

      {err && <Notice kind="error">{err}</Notice>}
      {ok && <Notice kind="ok">{ok}</Notice>}
      <button className="btn-primary" disabled={busy}>
        {place ? t.common.save : t.common.create}
      </button>
    </form>
  );
}

function PhotosTab({ place }: { place: Place }) {
  const { t, locale } = useApp();
  const errText = useErrorText();
  const { data, reload } = useLoad<{ items: Photo[] }>(`/api/business/places/${place.id}/photos`);
  const [kind, setKind] = useState("gallery");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  const kinds = Object.entries(t.place.kinds);
  return (
    <div className="space-y-5">
      <div className="card flex flex-wrap items-end gap-3 p-4">
        <div>
          <label className="label">{t.business.photoKind}</label>
          <select className="field" value={kind} onChange={(e) => setKind(e.target.value)}>
            {kinds.map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-48 flex-1">
          <label className="label">{t.photos.titleLabel}</label>
          <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
        </div>
        <input
          ref={ref}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={async (e) => {
            const files = Array.from(e.target.files ?? []);
            if (!files.length) return;
            setBusy(true);
            setMsg("");
            let pending = false;
            try {
              for (const file of files) {
                const r = await upload<{ pending: boolean }>(`/api/business/places/${place.id}/photos`, file, { kind, [`title_${locale}`]: title });
                pending ||= r.pending;
              }
              setMsg(pending ? t.photos.uploadPending : t.photos.uploadDone);
              setTitle("");
              reload();
            } catch (e2) {
              setMsg(errText(e2));
            } finally {
              setBusy(false);
              if (ref.current) ref.current.value = "";
            }
          }}
        />
        <button className="btn-primary" disabled={busy} onClick={() => ref.current?.click()}>
          {busy ? t.common.uploading : `📷 ${t.common.upload}`}
        </button>
        {msg && <span className="text-sm text-ink/60">{msg}</span>}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {data?.items.map((p) => (
          <div key={p.id} className="card overflow-hidden">
            <img src={p.thumb_url} alt="" className="aspect-square w-full object-cover" />
            <div className="flex items-center justify-between gap-2 p-2 text-xs">
              <span className="truncate">{(t.place.kinds as Record<string, string>)[p.kind]}</span>
              <StatusBadge status={p.status} />
            </div>
            <button
              className="w-full border-t border-sand-200 py-1.5 text-xs text-mars-600 hover:bg-mars-100"
              onClick={async () => {
                if (!confirm(t.common.confirmDelete)) return;
                await api(`/api/business/photos/${p.id}`, "DELETE");
                reload();
              }}
            >
              {t.common.delete}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function ItemsTab({ place }: { place: Place }) {
  const { t, locale } = useApp();
  const errText = useErrorText();
  const { data, reload } = useLoad<{ items: Item[] }>(`/api/business/places/${place.id}/items`);
  const blank = { name_fa: "", name_en: "", description_fa: "", group_name: "", price: 0, is_available: true };
  const [f, setF] = useState(blank);
  const [err, setErr] = useState("");
  return (
    <div className="space-y-5">
      <form
        className="card grid gap-3 p-4 sm:grid-cols-6"
        onSubmit={async (e) => {
          e.preventDefault();
          setErr("");
          try {
            await api(`/api/business/places/${place.id}/items`, "POST", { ...f, price: Number(f.price) || 0 });
            setF(blank);
            reload();
          } catch (e2) {
            setErr(errText(e2));
          }
        }}
      >
        <input className="field sm:col-span-2" placeholder={`${t.business.itemName} *`} value={f.name_fa} onChange={(e) => setF({ ...f, name_fa: e.target.value })} required maxLength={160} />
        <input className="field sm:col-span-2" dir="ltr" placeholder="Name (EN)" value={f.name_en} onChange={(e) => setF({ ...f, name_en: e.target.value })} maxLength={160} />
        <input className="field" placeholder={t.business.itemGroup} value={f.group_name} onChange={(e) => setF({ ...f, group_name: e.target.value })} maxLength={80} />
        <input className="field" dir="ltr" type="number" min={0} placeholder={t.business.itemPrice} value={f.price || ""} onChange={(e) => setF({ ...f, price: Number(e.target.value) })} />
        <input className="field sm:col-span-5" placeholder="…" value={f.description_fa} onChange={(e) => setF({ ...f, description_fa: e.target.value })} maxLength={1000} />
        <button className="btn-primary">+ {t.business.addItem}</button>
        {err && <p className="text-sm text-mars-600 sm:col-span-6">{err}</p>}
      </form>
      <div className="grid gap-3 sm:grid-cols-2">
        {data?.items.map((it) => (
          <div key={it.id} className="card flex gap-3 p-3">
            <div className="w-20 shrink-0">
              <ImageField value={it.image} endpoint={`/api/business/items/${it.id}/image`} extract={(r) => r.item.image} onChange={() => reload()} compact />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <b>{loc(it, "name", locale)}</b>
                <span className="text-sm text-sea-600">{price(it.price, locale, t.common.toman)}</span>
              </div>
              <div className="text-xs text-ink/50">{it.group_name}</div>
              <div className="mt-2 flex gap-2 text-xs">
                <label className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={it.is_available}
                    onChange={async (e) => {
                      await api(`/api/business/items/${it.id}`, "PUT", { is_available: e.target.checked });
                      reload();
                    }}
                  />
                  {t.business.itemAvailable}
                </label>
                <button
                  className="text-mars-600 hover:underline"
                  onClick={async () => {
                    if (!confirm(t.common.confirmDelete)) return;
                    await api(`/api/business/items/${it.id}`, "DELETE");
                    reload();
                  }}
                >
                  {t.common.delete}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ReviewsTab({ place }: { place: Place }) {
  const { t, locale } = useApp();
  const { data } = useLoad<{ items: PublicReview[] }>(`/api/business/places/${place.id}/reviews`);
  if (!data) return <Spinner />;
  if (!data.items.length) return <p className="text-ink/60">{t.place.noReviews}</p>;
  return (
    <ul className="space-y-3">
      {data.items.map((r) => (
        <li key={r.id} className="card p-4 text-sm">
          <div className="flex justify-between">
            <b>{r.user_name}</b>
            <span className="text-sun-500">{"★".repeat(r.rating ?? 0)}</span>
          </div>
          <p className="mt-2 whitespace-pre-line text-ink/80">{r.body}</p>
          <div className="mt-1 text-xs text-ink/40">{date(r.created_at, locale)}</div>
        </li>
      ))}
    </ul>
  );
}

function AdsTab({ place }: { place: Place }) {
  const { t, locale, boot } = useApp();
  const errText = useErrorText();
  const { data } = useLoad<{ items: Plan[] }>("/api/plans");
  const [gateway, setGateway] = useState("aqayepardakht");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const until = place.featured_until && new Date(place.featured_until) > new Date() ? place.featured_until : null;
  return (
    <div className="space-y-5">
      <Notice>{t.business.plansIntro}</Notice>
      {until && (
        <Notice kind="ok">
          ★ {t.business.featuredUntil}: {date(until, locale)}
        </Notice>
      )}
      {!boot.features.payments_enabled ? (
        <Notice kind="warn">{t.business.paymentsDisabled}</Notice>
      ) : (
        <div className="flex items-center gap-2">
          <span className="text-sm">{t.business.gateway}:</span>
          {[
            ["aqayepardakht", "آقای پرداخت"],
            ["irandargah", "ایران درگاه"],
          ].map(([k, label]) => (
            <button key={k} className={cls("chip", gateway === k && "chip-active")} onClick={() => setGateway(k)}>
              {label}
            </button>
          ))}
        </div>
      )}
      {place.status !== "published" && <Notice kind="warn">{t.business.pendingNotice}</Notice>}
      <div className="grid gap-4 sm:grid-cols-3">
        {data?.items.map((p) => (
          <div key={p.id} className="card flex flex-col p-5">
            <h4 className="text-lg font-extrabold text-sea-900">{loc(p, "name", locale)}</h4>
            <p className="mt-1 flex-1 text-sm text-ink/60">{loc(p, "description", locale)}</p>
            <div className="mt-4 text-2xl font-black text-mars-600">{price(p.price, locale, t.common.toman)}</div>
            <div className="text-xs text-ink/50">
              {num(p.duration_days, locale)} {t.business.days}
            </div>
            <button
              className="btn-sun mt-4"
              disabled={!boot.features.payments_enabled || place.status !== "published" || busy !== null}
              onClick={async () => {
                setErr("");
                setBusy(p.id);
                try {
                  const r = await api<{ redirect_url: string }>(`/api/business/places/${place.id}/subscribe`, "POST", { plan_id: p.id, gateway, locale });
                  if (r.redirect_url.startsWith("https://")) window.location.href = r.redirect_url;
                } catch (e2) {
                  setErr(errText(e2));
                  setBusy(null);
                }
              }}
            >
              {t.business.buy}
            </button>
          </div>
        ))}
      </div>
      {err && <Notice kind="error">{err}</Notice>}
    </div>
  );
}

/** Tabbed editor for one place: info, photos, menu/products, reviews, ads. */
export function PlaceEditor({ id, mode }: { id: number; mode: Mode }) {
  const { t, locale } = useApp();
  const path = mode === "admin" ? `/api/admin/places/${id}` : `/api/business/places/${id}`;
  const { data, setData, error } = useLoad<{ place?: Place; item?: Place & { owner_phone?: string } }>(path);
  const [tab, setTab] = useState<"info" | "photos" | "items" | "reviews" | "ads">("info");
  const place = data?.place ?? data?.item;
  if (error) return <Notice kind="error">{t.common.error}</Notice>;
  if (!place) return <Spinner />;
  return (
    <div className="space-y-5">
      <div className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
        <div className="w-full sm:w-56">
          <ImageField
            value={place.cover_image}
            endpoint={`/api/business/places/${place.id}/cover`}
            extract={(r) => r.place.cover_image}
            onChange={(url) => setData({ ...data, place: { ...place, cover_image: url || null } })}
          />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-xl font-extrabold text-sea-900">{loc(place, "name", locale)}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink/60">
            <StatusBadge status={place.status} /> 👁 {num(place.view_count, locale)} · ★ {place.rating_avg.toFixed(1)} ({num(place.rating_count, locale)})
          </div>
        </div>
        <Link href={`/${locale}/${place.status === "published" ? "places" : "preview"}/${place.slug}`} className="btn-outline btn-sm" target="_blank">
          {t.business.viewPage}
        </Link>
      </div>
      {place.status === "pending" && <Notice kind="warn">{t.business.pendingNotice}</Notice>}
      {place.status === "rejected" && <Notice kind="error">{t.business.rejectedNotice}</Notice>}
      <Tabs
        tabs={[
          ["info", t.business.info],
          ["photos", t.business.photos],
          ["items", t.business.items],
          ["reviews", t.business.reviews],
          ["ads", t.business.ads],
        ]}
        active={tab}
        onChange={setTab}
      />
      {tab === "info" && <PlaceForm mode={mode} place={place} onSaved={(p) => setData({ place: { ...place, ...p } })} />}
      {tab === "photos" && <PhotosTab place={place} />}
      {tab === "items" && <ItemsTab place={place} />}
      {tab === "reviews" && <ReviewsTab place={place} />}
      {tab === "ads" && <AdsTab place={place} />}
    </div>
  );
}
