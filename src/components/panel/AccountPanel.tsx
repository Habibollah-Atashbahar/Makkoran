"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PlaceCardView } from "@/components/site/cards";
import { useApp, useAuth, useErrorText } from "@/components/providers";
import { api } from "@/lib/client-api";
import { date, loc } from "@/lib/format";
import type { Photo, PlaceCard, User } from "@/lib/types";
import { ImageField, Notice, RequireRole, Spinner, StatusBadge, Tabs, useLoad } from "./ui";

type MyReview = { id: number; body: string; rating: number | null; status: string; created_at: string; place_slug: string | null; place_name_fa: string | null; place_name_en: string | null };

function Profile() {
  const { t } = useApp();
  const { user, setUser } = useAuth();
  const errText = useErrorText();
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (!user) return null;
  return (
    <form
      className="card max-w-xl space-y-4 p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          const r = await api<{ user: User }>("/api/me/profile", "PUT", { name, email });
          setUser(r.user);
          setMsg({ ok: true, text: t.common.saved });
        } catch (e2) {
          setMsg({ ok: false, text: errText(e2) });
        }
      }}
    >
      <div>
        <div className="label">{t.account.avatar}</div>
        <ImageField value={user.avatar} endpoint="/api/me/avatar" extract={(r) => r.user.avatar} onChange={(url) => setUser({ ...user, avatar: url })} />
      </div>
      <div>
        <label className="label">{t.auth.name}</label>
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={120} />
      </div>
      <div>
        <label className="label">{t.auth.phone}</label>
        <input className="field" dir="ltr" value={user.phone ?? ""} disabled />
      </div>
      <div>
        <label className="label">{t.auth.email}</label>
        <input className="field" dir="ltr" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      {msg && <Notice kind={msg.ok ? "ok" : "error"}>{msg.text}</Notice>}
      <button className="btn-primary">{t.common.save}</button>
    </form>
  );
}

function Security() {
  const { t, locale } = useApp();
  const { setUser } = useAuth();
  const router = useRouter();
  const errText = useErrorText();
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div className="max-w-xl space-y-5">
      <form
        className="card space-y-4 p-6"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api("/api/me/password", "PUT", { current_password: cur, new_password: next });
            setCur("");
            setNext("");
            setMsg({ ok: true, text: t.common.saved });
          } catch (e2) {
            setMsg({ ok: false, text: errText(e2) });
          }
        }}
      >
        <h3 className="font-extrabold text-sea-900">{t.account.changePassword}</h3>
        <input className="field" dir="ltr" type="password" placeholder={t.account.currentPassword} value={cur} onChange={(e) => setCur(e.target.value)} required autoComplete="current-password" />
        <input className="field" dir="ltr" type="password" placeholder={t.auth.newPassword} value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} autoComplete="new-password" />
        {msg && <Notice kind={msg.ok ? "ok" : "error"}>{msg.text}</Notice>}
        <button className="btn-primary">{t.common.save}</button>
      </form>
      <button
        className="btn-mars"
        onClick={async () => {
          await api("/api/auth/logout-all", "POST");
          setUser(null);
          router.push(`/${locale}/login`);
        }}
      >
        {t.account.logoutAll}
      </button>
    </div>
  );
}

function Favorites() {
  const { t, locale } = useApp();
  const { data } = useLoad<{ items: PlaceCard[] }>("/api/me/favorites");
  if (!data) return <Spinner />;
  if (!data.items.length) return <p className="text-ink/60">{t.common.noResults}</p>;
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {data.items.map((p) => (
        <PlaceCardView key={p.id} p={p} locale={locale} t={t} />
      ))}
    </div>
  );
}

function MyReviews() {
  const { t, locale } = useApp();
  const { data, reload } = useLoad<{ items: MyReview[] }>("/api/me/reviews");
  if (!data) return <Spinner />;
  if (!data.items.length) return <p className="text-ink/60">{t.common.noResults}</p>;
  return (
    <ul className="space-y-3">
      {data.items.map((r) => (
        <li key={r.id} className="card p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {r.place_slug ? (
              <Link className="font-bold text-sea-600 hover:underline" href={`/${locale}/places/${r.place_slug}`}>
                {locale === "en" ? r.place_name_en || r.place_name_fa : r.place_name_fa}
              </Link>
            ) : (
              <span className="font-bold">📷</span>
            )}
            <div className="flex items-center gap-2">
              {r.rating ? <span className="text-sun-500">{"★".repeat(r.rating)}</span> : null}
              <StatusBadge status={r.status} />
            </div>
          </div>
          <p className="mt-2 whitespace-pre-line text-ink/80">{r.body}</p>
          <div className="mt-2 flex justify-between text-xs text-ink/40">
            <span>{date(r.created_at, locale)}</span>
            <button
              className="text-mars-600 hover:underline"
              onClick={async () => {
                if (!confirm(t.common.confirmDelete)) return;
                await api(`/api/me/reviews/${r.id}`, "DELETE");
                reload();
              }}
            >
              {t.common.delete}
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function MyPhotos() {
  const { t, locale } = useApp();
  const { data } = useLoad<{ items: Photo[] }>("/api/me/photos");
  if (!data) return <Spinner />;
  return (
    <div className="space-y-4">
      <Link href={`/${locale}/photos`} className="btn-outline">
        📷 {t.photos.upload}
      </Link>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {data.items.map((p) => (
          <div key={p.id} className="card overflow-hidden">
            <img src={p.thumb_url} alt="" className="aspect-square w-full object-cover" />
            <div className="flex items-center justify-between gap-1 p-2 text-xs">
              <span className="truncate">{loc(p, "title", locale)}</span>
              <StatusBadge status={p.status} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AccountPanel() {
  const { t } = useApp();
  const [tab, setTab] = useState<"profile" | "favorites" | "reviews" | "photos" | "security">("profile");
  return (
    <RequireRole roles={["user", "business", "admin"]}>
      <div className="container-x space-y-6 py-8">
        <h1 className="section-title">{t.account.title}</h1>
        <Tabs
          tabs={[
            ["profile", t.account.profile],
            ["favorites", t.account.favorites],
            ["reviews", t.account.myReviews],
            ["photos", t.account.myPhotos],
            ["security", t.account.security],
          ]}
          active={tab}
          onChange={setTab}
        />
        {tab === "profile" && <Profile />}
        {tab === "favorites" && <Favorites />}
        {tab === "reviews" && <MyReviews />}
        {tab === "photos" && <MyPhotos />}
        {tab === "security" && <Security />}
      </div>
    </RequireRole>
  );
}
