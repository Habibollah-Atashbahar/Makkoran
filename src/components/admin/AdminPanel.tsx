"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import LocationPicker from "@/components/map/LocationPicker";
import { PlaceEditor, PlaceForm } from "@/components/panel/PlaceEditor";
import { ImageField, Modal, Notice, PanelShell, RequireRole, Spinner, StatusBadge, useLoad } from "@/components/panel/ui";
import { useApp, useErrorText } from "@/components/providers";
import { api, upload } from "@/lib/client-api";
import { cls, date, loc, num, price } from "@/lib/format";
import type { Paged, User } from "@/lib/types";
import { settingLabel } from "./setting-labels";
import ResourceManager, { type FieldDef } from "./ResourceManager";

type Any = Record<string, unknown> & { id: number };

function Dashboard() {
  const { t, locale } = useApp();
  const { data } = useLoad<Record<string, number>>("/api/admin/stats");
  if (!data) return <Spinner />;
  const links: Record<string, string> = {
    pending_places: "places?status=pending",
    pending_photos: "photos",
    pending_reviews: "reviews",
  };
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {Object.entries(t.admin.stats).map(([k, label]) => {
        const body = (
          <>
            <div className="text-xs text-ink/50">{label}</div>
            <div className={cls("mt-1 text-2xl font-black", k.startsWith("pending") && data[k] > 0 ? "text-mars-600" : "text-sea-900")}>{num(data[k] ?? 0, locale)}</div>
          </>
        );
        return links[k] ? (
          <Link key={k} href={`/${locale}/admin/${links[k]}`} className="card p-5 transition hover:-translate-y-0.5">
            {body}
          </Link>
        ) : (
          <div key={k} className="card p-5">
            {body}
          </div>
        );
      })}
    </div>
  );
}

function Cities() {
  const { t, locale } = useApp();
  const fields: FieldDef[] = [
    { name: "slug", label: "Slug (english, e.g. konarak)", required: true, dir: "ltr" },
    { name: "sort_order", label: "ترتیب / Order", type: "number" },
    { name: "name_fa", label: "نام (فارسی)", required: true },
    { name: "name_en", label: "Name (English)", required: true, dir: "ltr" },
    { name: "province_fa", label: "استان", defaultValue: "سیستان و بلوچستان" },
    { name: "province_en", label: "Province", dir: "ltr", defaultValue: "Sistan and Baluchestan" },
    { name: "summary_fa", label: "خلاصه (فارسی)", type: "textarea" },
    { name: "summary_en", label: "Summary (English)", type: "textarea", dir: "ltr" },
    { name: "description_fa", label: "توضیحات (فارسی)", type: "textarea" },
    { name: "description_en", label: "Description (English)", type: "textarea", dir: "ltr" },
    { name: "zoom", label: "Zoom", type: "number", defaultValue: 13 },
    { name: "is_active", label: t.admin.active, type: "checkbox", defaultValue: true },
    { name: "cover_image", label: t.business.cover, type: "image" },
    { name: "latlng", label: t.admin.pickLocation, type: "latlng" },
  ];
  return (
    <ResourceManager
      title={t.admin.cities}
      endpoint="/api/admin/cities"
      fields={fields}
      columns={[
        { label: t.common.city, render: (r) => <b>{loc(r, "name", locale)}</b> },
        { label: "Slug", render: (r) => <code className="text-xs">{String(r.slug)}</code> },
        { label: t.common.status, render: (r) => (r.is_active ? <span className="badge bg-sea-50 text-sea-700">{t.admin.active}</span> : <span className="badge bg-sand-200">{t.admin.inactive}</span>) },
      ]}
    />
  );
}

function Categories() {
  const { t, locale, boot } = useApp();
  const { data } = useLoad<{ items: Any[] }>("/api/admin/categories");
  const parents = (data?.items ?? []).filter((c) => !c.parent_id);
  const fields: FieldDef[] = [
    { name: "slug", label: "Slug", required: true, dir: "ltr" },
    {
      name: "parent_id",
      label: "والد / Parent",
      type: "select",
      options: [{ value: null, label: "—" }, ...parents.map((p) => ({ value: p.id, label: `${p.icon} ${loc(p, "name", locale)}` }))],
    },
    { name: "name_fa", label: "نام (فارسی)", required: true },
    { name: "name_en", label: "Name (English)", required: true, dir: "ltr" },
    { name: "icon", label: "Icon (emoji)", defaultValue: "📍" },
    { name: "color", label: "Color", type: "color", defaultValue: "#2c7a96" },
    { name: "sort_order", label: "Order", type: "number" },
    { name: "is_business", label: "کسب‌وکار می‌تواند ثبت کند / Business category", type: "checkbox", defaultValue: true },
    { name: "is_active", label: t.admin.active, type: "checkbox", defaultValue: true },
  ];
  void boot;
  return (
    <ResourceManager
      title={t.admin.categories}
      endpoint="/api/admin/categories"
      fields={fields}
      columns={[
        { label: t.common.category, render: (r) => <span>{String(r.icon)} {r.parent_id ? "↳ " : ""}<b>{loc(r, "name", locale)}</b></span> },
        { label: "Slug", render: (r) => <code className="text-xs">{String(r.slug)}</code> },
        { label: "🏪", render: (r) => (r.is_business ? "✓" : "—") },
        { label: t.common.status, render: (r) => (r.is_active ? "✓" : "✕") },
      ]}
    />
  );
}

function Culture() {
  const { t, locale, boot } = useApp();
  const fields: FieldDef[] = [
    { name: "city_id", label: t.common.city, type: "select", required: true, options: boot.cities.map((c) => ({ value: c.id, label: loc(c, "name", locale) })), defaultValue: boot.cities[0]?.id },
    { name: "slug", label: "Slug", required: true, dir: "ltr" },
    { name: "title_fa", label: "عنوان (فارسی)", required: true },
    { name: "title_en", label: "Title (English)", dir: "ltr" },
    { name: "summary_fa", label: "خلاصه", type: "textarea" },
    { name: "summary_en", label: "Summary", type: "textarea", dir: "ltr" },
    { name: "body_fa", label: "متن کامل (فارسی)", type: "textarea" },
    { name: "body_en", label: "Full text (English)", type: "textarea", dir: "ltr" },
    { name: "sort_order", label: "Order", type: "number" },
    { name: "is_published", label: t.common.published, type: "checkbox", defaultValue: true },
    { name: "cover_image", label: t.business.cover, type: "image" },
  ];
  return (
    <ResourceManager
      title={t.admin.culture}
      endpoint="/api/admin/culture"
      fields={fields}
      columns={[
        { label: "", render: (r) => (r.cover_image ? <img src={String(r.cover_image)} alt="" className="h-10 w-14 rounded object-cover" /> : null) },
        { label: t.photos.titleLabel, render: (r) => <b>{loc(r, "title", locale)}</b> },
        { label: t.common.city, render: (r) => loc(boot.cities.find((c) => c.id === r.city_id), "name", locale) },
        { label: t.common.status, render: (r) => (r.is_published ? "✓" : "✕") },
      ]}
    />
  );
}

function Plans() {
  const { t, locale } = useApp();
  const fields: FieldDef[] = [
    { name: "name_fa", label: "نام پلن", required: true },
    { name: "name_en", label: "Plan name", dir: "ltr" },
    { name: "price", label: `${t.business.itemPrice}`, type: "number", required: true },
    { name: "duration_days", label: t.business.days, type: "number", required: true, defaultValue: 30 },
    { name: "description_fa", label: "توضیحات", type: "textarea" },
    { name: "description_en", label: "Description", type: "textarea", dir: "ltr" },
    { name: "priority", label: "Priority", type: "number" },
    { name: "sort_order", label: "Order", type: "number" },
    { name: "featured", label: t.common.featured, type: "checkbox", defaultValue: true },
    { name: "is_active", label: t.admin.active, type: "checkbox", defaultValue: true },
  ];
  return (
    <ResourceManager
      title={t.admin.plans}
      endpoint="/api/admin/plans"
      fields={fields}
      columns={[
        { label: t.business.itemName, render: (r) => <b>{loc(r, "name", locale)}</b> },
        { label: t.business.itemPrice, render: (r) => price(Number(r.price), locale, t.common.toman) },
        { label: t.business.days, render: (r) => num(Number(r.duration_days), locale) },
        { label: t.common.status, render: (r) => (r.is_active ? "✓" : "✕") },
      ]}
    />
  );
}

type AdminPlaceRow = { id: number; slug: string; name_fa: string; status: string; cover_image: string | null; city_fa: string; category_fa: string; category_icon: string; owner_name: string | null; owner_phone: string | null; view_count: number; is_featured: boolean; featured_until: string | null };

function Places({ id }: { id?: string }) {
  const { t, locale, boot } = useApp();
  const router = useRouter();
  const [status, setStatus] = useState(() => (typeof window !== "undefined" ? (new URLSearchParams(window.location.search).get("status") ?? "") : ""));
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const [page, setPage] = useState(1);
  const [grant, setGrant] = useState<AdminPlaceRow | null>(null);
  const [days, setDays] = useState(30);
  const query = useMemo(() => {
    const u = new URLSearchParams({ page: String(page) });
    if (status) u.set("status", status);
    if (q) u.set("q", q);
    if (city) u.set("city_id", city);
    return u.toString();
  }, [status, q, city, page]);
  const { data, reload } = useLoad<Paged<AdminPlaceRow>>(id ? null : `/api/admin/places?${query}`);

  if (id === "new") return <PlaceForm mode="admin" onSaved={(p) => router.push(`/${locale}/admin/places/${p.id}`)} />;
  if (id) return <PlaceEditor id={Number(id)} mode="admin" />;

  const setPlaceStatus = async (row: AdminPlaceRow, s: string) => {
    await api(`/api/admin/places/${row.id}`, "PUT", { status: s });
    reload();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold text-sea-900">{t.admin.places}</h2>
        <Link href={`/${locale}/admin/places/new`} className="btn-primary btn-sm">
          + {t.admin.new}
        </Link>
      </div>
      <div className="flex flex-wrap gap-2">
        <input className="field !w-56" placeholder={t.common.search} value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} />
        <select className="field !w-auto" value={status} onChange={(e) => (setStatus(e.target.value), setPage(1))}>
          <option value="">{t.common.all}</option>
          {["pending", "published", "rejected", "hidden"].map((s) => (
            <option key={s} value={s}>
              {(t.common as Record<string, string>)[s]}
            </option>
          ))}
        </select>
        <select className="field !w-auto" value={city} onChange={(e) => (setCity(e.target.value), setPage(1))}>
          <option value="">{t.explore.allCities}</option>
          {boot.cities.map((c) => (
            <option key={c.id} value={c.id}>
              {loc(c, "name", locale)}
            </option>
          ))}
        </select>
      </div>
      {!data ? (
        <Spinner />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <tbody>
              {data.items.map((r) => (
                <tr key={r.id} className="border-b border-sand-200 last:border-0 hover:bg-sand-50">
                  <td className="p-3">
                    <div className="h-12 w-16 overflow-hidden rounded-lg bg-sand-200">{r.cover_image && <img src={r.cover_image} alt="" className="h-full w-full object-cover" />}</div>
                  </td>
                  <td className="p-3">
                    <Link href={`/${locale}/admin/places/${r.id}`} className="font-bold text-sea-700 hover:underline">
                      {r.name_fa}
                    </Link>
                    <div className="text-xs text-ink/50">
                      {r.category_icon} {r.category_fa} · {r.city_fa} · 👁 {num(r.view_count, locale)}
                    </div>
                  </td>
                  <td className="p-3 text-xs">
                    {r.owner_name ?? "—"}
                    <div dir="ltr" className="text-ink/50">
                      {r.owner_phone}
                    </div>
                  </td>
                  <td className="p-3">
                    <StatusBadge status={r.status} />
                    {(r.is_featured || (r.featured_until && new Date(r.featured_until) > new Date())) && <span className="badge ms-1 bg-sun-100 text-sun-600">★</span>}
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    {r.status !== "published" && (
                      <button className="btn-ghost btn-sm text-sea-600" onClick={() => setPlaceStatus(r, "published")}>
                        {t.common.approve}
                      </button>
                    )}
                    {r.status === "pending" && (
                      <button className="btn-ghost btn-sm text-mars-600" onClick={() => setPlaceStatus(r, "rejected")}>
                        {t.common.reject}
                      </button>
                    )}
                    <button className="btn-ghost btn-sm" onClick={() => setGrant(r)}>
                      ★
                    </button>
                    <button
                      className="btn-ghost btn-sm text-mars-600"
                      onClick={async () => {
                        if (!confirm(t.common.confirmDelete)) return;
                        await api(`/api/admin/places/${r.id}`, "DELETE");
                        reload();
                      }}
                    >
                      {t.common.delete}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.items.length === 0 && <p className="p-6 text-center text-ink/50">{t.common.noResults}</p>}
        </div>
      )}
      {data && data.pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button className="btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            {t.common.prev}
          </button>
          <span className="text-sm">
            {page}/{data.pages}
          </span>
          <button className="btn-outline btn-sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>
            {t.common.next}
          </button>
        </div>
      )}
      {grant && (
        <Modal title={`${t.admin.grant}: ${grant.name_fa}`} onClose={() => setGrant(null)}>
          <div className="flex items-end gap-3">
            <div>
              <label className="label">{t.admin.grantDays}</label>
              <input className="field" type="number" min={1} max={3650} value={days} onChange={(e) => setDays(Number(e.target.value))} />
            </div>
            <button
              className="btn-sun"
              onClick={async () => {
                await api(`/api/admin/places/${grant.id}/grant`, "POST", { days });
                setGrant(null);
                reload();
              }}
            >
              {t.common.save}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

type AdminPhoto = { id: number; url: string; thumb_url: string; title_fa: string; title_en: string; caption_fa: string; caption_en: string; address_fa: string; address_en: string; lat: number | null; lng: number | null; kind: string; status: string; sort_order: number; place_id: number | null; city_id: number; place_fa: string | null; city_fa: string; uploader_name: string | null; created_at: string };

function Photos() {
  const { t, locale, boot } = useApp();
  const errText = useErrorText();
  const [status, setStatus] = useState("pending");
  const [page, setPage] = useState(1);
  const { data, reload } = useLoad<Paged<AdminPhoto>>(`/api/admin/photos?page=${page}${status ? `&status=${status}` : ""}`);
  const [edit, setEdit] = useState<AdminPhoto | null>(null);
  const [up, setUp] = useState({ city_id: boot.cities[0]?.id ?? 0, place_id: "", title_fa: "", title_en: "", address_fa: "", kind: "gallery" });
  const [upPos, setUpPos] = useState<{ lat: number; lng: number } | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const setPhotoStatus = async (p: AdminPhoto, s: string) => {
    await api(`/api/admin/photos/${p.id}`, "PUT", { status: s });
    reload();
  };

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-extrabold text-sea-900">{t.admin.photos}</h2>
      <details className="card p-4">
        <summary className="cursor-pointer font-bold text-sea-700">📷 {t.admin.uploadPhotos}</summary>
        <form
          className="mt-4 grid gap-3 sm:grid-cols-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!files.length) return;
            setBusy(true);
            setMsg("");
            try {
              for (const f of files) {
                await upload("/api/admin/photos", f, {
                  ...up,
                  place_id: up.place_id || undefined,
                  city_id: up.place_id ? undefined : up.city_id,
                  lat: upPos?.lat,
                  lng: upPos?.lng,
                });
              }
              setMsg(t.common.saved);
              setFiles([]);
              reload();
            } catch (e2) {
              setMsg(errText(e2));
            } finally {
              setBusy(false);
            }
          }}
        >
          <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="field sm:col-span-2" onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
          <select className="field" value={up.city_id} onChange={(e) => setUp({ ...up, city_id: Number(e.target.value) })}>
            {boot.cities.map((c) => (
              <option key={c.id} value={c.id}>
                {loc(c, "name", locale)}
              </option>
            ))}
          </select>
          <input className="field" dir="ltr" placeholder="Place ID (optional)" value={up.place_id} onChange={(e) => setUp({ ...up, place_id: e.target.value.replace(/\D/g, "") })} />
          <input className="field" placeholder="عنوان (فارسی)" value={up.title_fa} onChange={(e) => setUp({ ...up, title_fa: e.target.value })} />
          <input className="field" dir="ltr" placeholder="Title (English)" value={up.title_en} onChange={(e) => setUp({ ...up, title_en: e.target.value })} />
          <input className="field sm:col-span-2" placeholder={t.common.address} value={up.address_fa} onChange={(e) => setUp({ ...up, address_fa: e.target.value })} />
          <div className="sm:col-span-2">
            <LocationPicker lat={upPos?.lat} lng={upPos?.lng} onChange={(lat, lng) => setUpPos({ lat, lng })} className="h-52" />
          </div>
          <div className="flex items-center gap-3 sm:col-span-2">
            <button className="btn-primary" disabled={busy || !files.length}>
              {busy ? t.common.uploading : t.common.upload}
            </button>
            {msg && <span className="text-sm text-ink/60">{msg}</span>}
          </div>
        </form>
      </details>
      <div className="flex gap-2">
        {["pending", "approved", "rejected", ""].map((s) => (
          <button key={s} className={cls("chip", status === s && "chip-active")} onClick={() => (setStatus(s), setPage(1))}>
            {s ? (t.common as Record<string, string>)[s] : t.common.all}
          </button>
        ))}
      </div>
      {!data ? (
        <Spinner />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {data.items.map((p) => (
            <div key={p.id} className="card overflow-hidden">
              <a href={p.url} target="_blank" rel="noopener">
                <img src={p.thumb_url} alt="" className="aspect-[4/3] w-full object-cover" />
              </a>
              <div className="space-y-1 p-3 text-xs">
                <div className="flex items-center justify-between gap-1">
                  <b className="truncate">{p.title_fa || p.place_fa || "—"}</b>
                  <StatusBadge status={p.status} />
                </div>
                <div className="truncate text-ink/50">
                  {p.city_fa}
                  {p.place_fa ? ` · ${p.place_fa}` : ""}
                </div>
                <div className="truncate text-ink/50">👤 {p.uploader_name ?? "—"}</div>
                <div className="flex flex-wrap gap-1 pt-1">
                  {p.status !== "approved" && (
                    <button className="btn-primary btn-sm !px-2" onClick={() => setPhotoStatus(p, "approved")}>
                      {t.common.approve}
                    </button>
                  )}
                  {p.status !== "rejected" && (
                    <button className="btn-outline btn-sm !px-2" onClick={() => setPhotoStatus(p, "rejected")}>
                      {t.common.reject}
                    </button>
                  )}
                  <button className="btn-ghost btn-sm !px-2" onClick={() => setEdit(p)}>
                    {t.common.edit}
                  </button>
                  <button
                    className="btn-ghost btn-sm !px-2 text-mars-600"
                    onClick={async () => {
                      if (!confirm(t.common.confirmDelete)) return;
                      await api(`/api/admin/photos/${p.id}`, "DELETE");
                      reload();
                    }}
                  >
                    ✕
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {data && data.pages > 1 && (
        <div className="flex justify-center gap-3">
          <button className="btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            {t.common.prev}
          </button>
          <button className="btn-outline btn-sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>
            {t.common.next}
          </button>
        </div>
      )}
      {edit && <PhotoEdit photo={edit} onClose={() => setEdit(null)} onSaved={() => (setEdit(null), reload())} />}
    </div>
  );
}

function PhotoEdit({ photo, onClose, onSaved }: { photo: AdminPhoto; onClose: () => void; onSaved: () => void }) {
  const { t } = useApp();
  const errText = useErrorText();
  const [f, setF] = useState({ ...photo });
  const [err, setErr] = useState("");
  return (
    <Modal title={t.common.edit} onClose={onClose} wide>
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api(`/api/admin/photos/${photo.id}`, "PUT", {
              title_fa: f.title_fa,
              title_en: f.title_en,
              caption_fa: f.caption_fa,
              caption_en: f.caption_en,
              address_fa: f.address_fa,
              address_en: f.address_en,
              lat: f.lat,
              lng: f.lng,
              kind: f.kind,
              status: f.status,
              sort_order: Number(f.sort_order) || 0,
            });
            onSaved();
          } catch (e2) {
            setErr(errText(e2));
          }
        }}
      >
        <img src={photo.thumb_url} alt="" className="h-40 w-full rounded-xl object-cover sm:col-span-2" />
        <input className="field" placeholder="عنوان" value={f.title_fa} onChange={(e) => setF({ ...f, title_fa: e.target.value })} />
        <input className="field" dir="ltr" placeholder="Title" value={f.title_en} onChange={(e) => setF({ ...f, title_en: e.target.value })} />
        <textarea className="field" placeholder="توضیح" value={f.caption_fa} onChange={(e) => setF({ ...f, caption_fa: e.target.value })} />
        <textarea className="field" dir="ltr" placeholder="Caption" value={f.caption_en} onChange={(e) => setF({ ...f, caption_en: e.target.value })} />
        <input className="field" placeholder="آدرس" value={f.address_fa} onChange={(e) => setF({ ...f, address_fa: e.target.value })} />
        <input className="field" dir="ltr" placeholder="Address" value={f.address_en} onChange={(e) => setF({ ...f, address_en: e.target.value })} />
        <select className="field" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
          {Object.entries(t.place.kinds).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        <select className="field" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
          {["pending", "approved", "rejected"].map((s) => (
            <option key={s} value={s}>
              {(t.common as Record<string, string>)[s]}
            </option>
          ))}
        </select>
        <div className="sm:col-span-2">
          <LocationPicker lat={f.lat} lng={f.lng} onChange={(lat, lng) => setF((p) => ({ ...p, lat, lng }))} className="h-56" />
        </div>
        {err && <p className="text-sm text-mars-600 sm:col-span-2">{err}</p>}
        <button className="btn-primary sm:col-span-2">{t.common.save}</button>
      </form>
    </Modal>
  );
}

type AdminReview = { id: number; body: string; rating: number | null; status: string; place_fa: string | null; photo_thumb: string | null; user_name: string; user_phone: string | null; created_at: string };

function Reviews() {
  const { t, locale } = useApp();
  const [status, setStatus] = useState("pending");
  const { data, reload } = useLoad<Paged<AdminReview>>(`/api/admin/reviews?per_page=100${status ? `&status=${status}` : ""}`);
  const act = async (r: AdminReview, s: string) => {
    await api(`/api/admin/reviews/${r.id}`, "PUT", { status: s });
    reload();
  };
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-extrabold text-sea-900">{t.admin.reviews}</h2>
      <div className="flex gap-2">
        {["pending", "approved", "rejected", ""].map((s) => (
          <button key={s} className={cls("chip", status === s && "chip-active")} onClick={() => setStatus(s)}>
            {s ? (t.common as Record<string, string>)[s] : t.common.all}
          </button>
        ))}
      </div>
      {!data ? (
        <Spinner />
      ) : (
        <ul className="space-y-3">
          {data.items.map((r) => (
            <li key={r.id} className="card flex gap-3 p-4 text-sm">
              {r.photo_thumb && <img src={r.photo_thumb} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <b>{r.user_name}</b> <span className="text-xs text-ink/40" dir="ltr">{r.user_phone}</span> → {r.place_fa ?? "📷"}
                  </span>
                  <span className="flex items-center gap-2">
                    {r.rating ? <span className="text-sun-500">{"★".repeat(r.rating)}</span> : null}
                    <StatusBadge status={r.status} />
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-line text-ink/80">{r.body}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1">
                  <span className="me-auto text-xs text-ink/40">{date(r.created_at, locale)}</span>
                  {r.status !== "approved" && (
                    <button className="btn-primary btn-sm" onClick={() => act(r, "approved")}>
                      {t.common.approve}
                    </button>
                  )}
                  {r.status !== "rejected" && (
                    <button className="btn-outline btn-sm" onClick={() => act(r, "rejected")}>
                      {t.common.reject}
                    </button>
                  )}
                  <button
                    className="btn-ghost btn-sm text-mars-600"
                    onClick={async () => {
                      if (!confirm(t.common.confirmDelete)) return;
                      await api(`/api/admin/reviews/${r.id}`, "DELETE");
                      reload();
                    }}
                  >
                    {t.common.delete}
                  </button>
                </div>
              </div>
            </li>
          ))}
          {data.items.length === 0 && <p className="text-ink/50">{t.common.noResults}</p>}
        </ul>
      )}
    </div>
  );
}

function Users() {
  const { t, locale } = useApp();
  const errText = useErrorText();
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const { data, reload } = useLoad<Paged<User & { is_active: boolean }>>(`/api/admin/users?page=${page}&q=${encodeURIComponent(q)}&role=${role}`);
  const [edit, setEdit] = useState<(User & { is_active: boolean }) | null>(null);
  const [f, setF] = useState({ role: "user", is_active: true, password: "" });
  const [err, setErr] = useState("");
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-extrabold text-sea-900">{t.admin.users}</h2>
      <div className="flex flex-wrap gap-2">
        <input className="field !w-60" placeholder={t.common.search} value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} />
        <select className="field !w-auto" value={role} onChange={(e) => (setRole(e.target.value), setPage(1))}>
          <option value="">{t.common.all}</option>
          {Object.entries(t.admin.roles).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </div>
      {!data ? (
        <Spinner />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <tbody>
              {data.items.map((u) => (
                <tr key={u.id} className="border-b border-sand-200 last:border-0">
                  <td className="p-3 font-bold">{u.name}</td>
                  <td className="p-3" dir="ltr">
                    {u.phone}
                  </td>
                  <td className="p-3 text-xs">{u.email}</td>
                  <td className="p-3">{(t.admin.roles as Record<string, string>)[u.role]}</td>
                  <td className="p-3">{u.is_active ? <span className="badge bg-sea-50 text-sea-700">{t.admin.active}</span> : <span className="badge bg-mars-100 text-mars-600">{t.admin.inactive}</span>}</td>
                  <td className="p-3 text-xs text-ink/50">{date(u.created_at, locale)}</td>
                  <td className="p-3">
                    <button
                      className="btn-ghost btn-sm"
                      onClick={() => {
                        setErr("");
                        setF({ role: u.role, is_active: u.is_active, password: "" });
                        setEdit(u);
                      }}
                    >
                      {t.common.edit}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && data.pages > 1 && (
        <div className="flex justify-center gap-3">
          <button className="btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            {t.common.prev}
          </button>
          <button className="btn-outline btn-sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>
            {t.common.next}
          </button>
        </div>
      )}
      {edit && (
        <Modal title={edit.name} onClose={() => setEdit(null)}>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api(`/api/admin/users/${edit.id}`, "PUT", { role: f.role, is_active: f.is_active, password: f.password || undefined });
                setEdit(null);
                reload();
              } catch (e2) {
                setErr(errText(e2));
              }
            }}
          >
            <div>
              <label className="label">{t.admin.role}</label>
              <select className="field" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
                {Object.entries(t.admin.roles).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} /> {t.admin.active}
            </label>
            <div>
              <label className="label">{t.admin.resetPassword}</label>
              <input className="field" dir="ltr" type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} minLength={8} autoComplete="new-password" />
            </div>
            {err && <Notice kind="error">{err}</Notice>}
            <button className="btn-primary">{t.common.save}</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

function Payments() {
  const { t, locale } = useApp();
  const [status, setStatus] = useState("");
  const { data } = useLoad<Paged<Record<string, string | number | null>>>(`/api/admin/payments?per_page=100${status ? `&status=${status}` : ""}`);
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-extrabold text-sea-900">{t.admin.payments}</h2>
      <div className="flex gap-2">
        {["", "paid", "pending", "failed"].map((s) => (
          <button key={s} className={cls("chip", status === s && "chip-active")} onClick={() => setStatus(s)}>
            {s || t.common.all}
          </button>
        ))}
      </div>
      {!data ? (
        <Spinner />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <tbody>
              {data.items.map((p) => (
                <tr key={String(p.id)} className="border-b border-sand-200 last:border-0">
                  <td className="p-3 text-xs">{date(String(p.created_at), locale)}</td>
                  <td className="p-3">{p.user_name}</td>
                  <td className="p-3">{p.place_fa}</td>
                  <td className="p-3">{p.plan_fa}</td>
                  <td className="p-3 whitespace-nowrap">{price(Number(p.amount), locale, t.common.toman)}</td>
                  <td className="p-3 text-xs">{p.gateway}</td>
                  <td className="p-3">
                    <StatusBadge status={String(p.status)} />
                  </td>
                  <td className="p-3 text-xs text-ink/50" dir="ltr">
                    {p.ref_id ?? p.message}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.items.length === 0 && <p className="p-6 text-center text-ink/50">{t.common.noResults}</p>}
        </div>
      )}
    </div>
  );
}

/** Settings form generated from the stored JSON (strings, numbers, booleans, nested objects). */
function JsonForm({ value, onChange, path = [] }: { value: Record<string, unknown>; onChange: (v: Record<string, unknown>) => void; path?: string[] }) {
  const { t, locale } = useApp();
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {Object.entries(value).map(([k, v]) => {
        const set = (nv: unknown) => onChange({ ...value, [k]: nv });
        const isLong = typeof v === "string" && (k.startsWith("about") || k.startsWith("bio") || k.includes("message"));
        const ltr = /(_en|url|key|pin|merchant|email|phone|website|github|linkedin|telegram|instagram|sender|template|avatar|lat|lng|zoom|gateway|provider)/.test(k);
        if (typeof v === "boolean")
          return (
            <label key={k} className="flex items-center gap-2 rounded-xl bg-sand-100 px-3 py-2.5 text-sm font-medium">
              <input type="checkbox" checked={v} onChange={(e) => set(e.target.checked)} />
              {settingLabel(k, locale)}
            </label>
          );
        if (v && typeof v === "object" && !Array.isArray(v))
          return (
            <fieldset key={k} className="rounded-xl border border-sand-300 p-3 sm:col-span-2">
              <legend className="px-1 text-sm font-bold text-sea-600">{settingLabel(k, locale)}</legend>
              <JsonForm value={v as Record<string, unknown>} onChange={set} path={[...path, k]} />
            </fieldset>
          );
        const secret = typeof v === "string" && v.startsWith("••••");
        return (
          <div key={k} className={cls(isLong && "sm:col-span-2")}>
            <label className="label">{settingLabel(k, locale)}</label>
            {k === "avatar" ? (
              <ImageField value={String(v ?? "")} onChange={(u) => set(u)} />
            ) : k === "provider" ? (
              <select className="field" value={String(v)} onChange={(e) => set(e.target.value)}>
                {["log", "kavenegar", "smsir"].map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            ) : k === "default_gateway" ? (
              <select className="field" value={String(v)} onChange={(e) => set(e.target.value)}>
                {["aqayepardakht", "irandargah"].map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            ) : isLong ? (
              <textarea className="field min-h-24" dir={ltr ? "ltr" : undefined} value={String(v ?? "")} onChange={(e) => set(e.target.value)} />
            ) : (
              <input
                className="field"
                dir={ltr ? "ltr" : undefined}
                type={typeof v === "number" ? "number" : "text"}
                step="any"
                value={String(v ?? "")}
                onChange={(e) => set(typeof v === "number" ? Number(e.target.value) : e.target.value)}
              />
            )}
            {secret && <p className="mt-1 text-xs text-ink/50">{t.admin.secretHint}</p>}
          </div>
        );
      })}
    </div>
  );
}

function Settings() {
  const { t } = useApp();
  const errText = useErrorText();
  const { data, setData } = useLoad<Record<string, Record<string, unknown>>>("/api/admin/settings");
  const [msg, setMsg] = useState<Record<string, string>>({});
  if (!data) return <Spinner />;
  return (
    <div className="space-y-6">
      <h2 className="text-xl font-extrabold text-sea-900">{t.admin.settings}</h2>
      {Object.entries(t.admin.settingsGroups).map(([key, label]) => (
        <form
          key={key}
          className="card space-y-4 p-5"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const r = await api<{ item: Record<string, unknown> }>(`/api/admin/settings/${key}`, "PUT", data[key]);
              setData({ ...data, [key]: r.item });
              setMsg({ ...msg, [key]: t.common.saved });
            } catch (e2) {
              setMsg({ ...msg, [key]: errText(e2) });
            }
          }}
        >
          <h3 className="font-extrabold text-sea-900">{label}</h3>
          <JsonForm value={data[key] ?? {}} onChange={(v) => setData({ ...data, [key]: v })} />
          <div className="flex items-center gap-3">
            <button className="btn-primary">{t.common.save}</button>
            {msg[key] && <span className="text-sm text-ink/60">{msg[key]}</span>}
          </div>
        </form>
      ))}
    </div>
  );
}

function Sms() {
  const { t, locale } = useApp();
  const errText = useErrorText();
  const { data, reload } = useLoad<{ items: { id: number; phone: string; message: string; provider: string; success: boolean; response: string; created_at: string }[] }>("/api/admin/sms/logs");
  const [test, setTest] = useState({ phone: "", message: "" });
  const [bc, setBc] = useState({ message: "", role: "" });
  const [msg, setMsg] = useState("");
  return (
    <div className="space-y-6">
      <h2 className="text-xl font-extrabold text-sea-900">{t.admin.sms}</h2>
      <Notice>{t.admin.settingsGroups.sms}: {t.admin.settings} → sms (provider: log / kavenegar / smsir)</Notice>
      <div className="grid gap-4 lg:grid-cols-2">
        <form
          className="card space-y-3 p-5"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await api("/api/admin/sms/test", "POST", test);
              setMsg("✓");
              reload();
            } catch (e2) {
              setMsg(errText(e2));
            }
          }}
        >
          <h3 className="font-bold">{t.admin.smsTest}</h3>
          <input className="field" dir="ltr" placeholder="09xxxxxxxxx" value={test.phone} onChange={(e) => setTest({ ...test, phone: e.target.value })} required />
          <textarea className="field" placeholder={t.admin.message} value={test.message} onChange={(e) => setTest({ ...test, message: e.target.value })} required maxLength={700} />
          <button className="btn-primary">{t.admin.send}</button>
        </form>
        <form
          className="card space-y-3 p-5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!confirm(`${t.admin.smsBroadcast}?`)) return;
            try {
              const r = await api<{ queued: number }>("/api/admin/sms/broadcast", "POST", { message: bc.message, role: bc.role || undefined });
              setMsg(`${t.admin.queued}: ${num(r.queued, locale)}`);
            } catch (e2) {
              setMsg(errText(e2));
            }
          }}
        >
          <h3 className="font-bold">{t.admin.smsBroadcast}</h3>
          <select className="field" value={bc.role} onChange={(e) => setBc({ ...bc, role: e.target.value })} aria-label={t.admin.recipients}>
            <option value="">{t.admin.allUsers}</option>
            {Object.entries(t.admin.roles).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
          <textarea className="field" placeholder={t.admin.message} value={bc.message} onChange={(e) => setBc({ ...bc, message: e.target.value })} required maxLength={700} />
          <button className="btn-mars">{t.admin.send}</button>
        </form>
      </div>
      {msg && <Notice>{msg}</Notice>}
      <h3 className="font-bold">{t.admin.smsLogs}</h3>
      <div className="card overflow-x-auto">
        <table className="w-full text-xs">
          <tbody>
            {data?.items.map((l) => (
              <tr key={l.id} className="border-b border-sand-200 last:border-0">
                <td className="p-2">{date(l.created_at, locale)}</td>
                <td className="p-2" dir="ltr">
                  {l.phone}
                </td>
                <td className="max-w-xs truncate p-2">{l.message}</td>
                <td className="p-2">{l.provider}</td>
                <td className="p-2">{l.success ? "✓" : "✕"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Audit() {
  const { t, locale } = useApp();
  const { data } = useLoad<{ items: { id: number; actor_name: string | null; action: string; entity: string; entity_id: string; ip: string; created_at: string }[] }>("/api/admin/audit");
  if (!data) return <Spinner />;
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-extrabold text-sea-900">{t.admin.audit}</h2>
      <div className="card overflow-x-auto">
        <table className="w-full text-xs">
          <tbody>
            {data.items.map((l) => (
              <tr key={l.id} className="border-b border-sand-200 last:border-0">
                <td className="p-2 whitespace-nowrap">
                  {date(l.created_at, locale)} {new Date(l.created_at).toLocaleTimeString(locale === "fa" ? "fa-IR" : "en-GB")}
                </td>
                <td className="p-2">{l.actor_name}</td>
                <td className="p-2 font-semibold">{l.action}</td>
                <td className="p-2">
                  {l.entity} #{l.entity_id}
                </td>
                <td className="p-2" dir="ltr">
                  {l.ip}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AdminPanel({ section, id }: { section?: string; id?: string }) {
  const { t, locale } = useApp();
  const base = `/${locale}/admin`;
  const nav = [
    { href: base, label: `📊 ${t.admin.dashboard}`, exact: true },
    { href: `${base}/places`, label: `📍 ${t.admin.places}` },
    { href: `${base}/photos`, label: `📷 ${t.admin.photos}` },
    { href: `${base}/reviews`, label: `💬 ${t.admin.reviews}` },
    { href: `${base}/cities`, label: `🏙️ ${t.admin.cities}` },
    { href: `${base}/categories`, label: `🗂️ ${t.admin.categories}` },
    { href: `${base}/culture`, label: `🧵 ${t.admin.culture}` },
    { href: `${base}/plans`, label: `⭐ ${t.admin.plans}` },
    { href: `${base}/payments`, label: `💳 ${t.admin.payments}` },
    { href: `${base}/users`, label: `👥 ${t.admin.users}` },
    { href: `${base}/sms`, label: `✉️ ${t.admin.sms}` },
    { href: `${base}/settings`, label: `⚙️ ${t.admin.settings}` },
    { href: `${base}/audit`, label: `🧾 ${t.admin.audit}` },
  ];
  const content = (() => {
    switch (section) {
      case undefined:
        return <Dashboard />;
      case "places":
        return <Places id={id} />;
      case "photos":
        return <Photos />;
      case "reviews":
        return <Reviews />;
      case "cities":
        return <Cities />;
      case "categories":
        return <Categories />;
      case "culture":
        return <Culture />;
      case "plans":
        return <Plans />;
      case "payments":
        return <Payments />;
      case "users":
        return <Users />;
      case "sms":
        return <Sms />;
      case "settings":
        return <Settings />;
      case "audit":
        return <Audit />;
      default:
        return <Notice kind="error">404</Notice>;
    }
  })();
  return (
    <RequireRole roles={["admin"]}>
      <PanelShell title={t.admin.title} nav={nav}>
        {content}
      </PanelShell>
    </RequireRole>
  );
}
