"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import LocationPicker from "@/components/map/LocationPicker";
import { useApp, useAuth, useErrorText } from "@/components/providers";
import { api } from "@/lib/client-api";
import { cls, loc } from "@/lib/format";
import type { User } from "@/lib/types";

function homeFor(u: User, locale: string) {
  if (u.role === "admin") return `/${locale}/admin`;
  if (u.role === "business") return `/${locale}/business`;
  return `/${locale}/account`;
}

/** Only allow same-site relative redirects after login. */
function safeNext(n: string | null): string | null {
  return n && n.startsWith("/") && !n.startsWith("//") ? n : null;
}

function OtpButton({ phone, purpose }: { phone: string; purpose: "register" | "login" | "reset" }) {
  const { t } = useApp();
  const errText = useErrorText();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        className="btn-outline btn-sm shrink-0"
        disabled={busy || phone.length < 10}
        onClick={async () => {
          setBusy(true);
          try {
            await api("/api/auth/otp", "POST", { phone, purpose });
            setMsg(t.auth.otpSent);
          } catch (e) {
            setMsg(errText(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        {t.auth.sendOtp}
      </button>
      {msg && <span className="text-xs text-ink/60">{msg}</span>}
    </div>
  );
}

export function LoginForm() {
  const { t, locale, boot } = useApp();
  const { setUser } = useAuth();
  const router = useRouter();
  const sp = useSearchParams();
  const errText = useErrorText();
  const [mode, setMode] = useState<"password" | "otp" | "reset">("password");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  const sms = boot.features.sms_verification;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setOk("");
    try {
      if (mode === "reset") {
        await api("/api/auth/reset-password", "POST", { phone: identifier, code, new_password: password });
        setOk(t.auth.resetDone);
        setMode("password");
        setPassword("");
        return;
      }
      const r =
        mode === "otp"
          ? await api<{ user: User }>("/api/auth/login-otp", "POST", { phone: identifier, code })
          : await api<{ user: User }>("/api/auth/login", "POST", { identifier, password });
      setUser(r.user);
      router.push(safeNext(sp.get("next")) ?? homeFor(r.user, locale));
      router.refresh();
    } catch (e2) {
      setErr(errText(e2));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card mx-auto w-full max-w-md space-y-4 p-6 sm:p-8">
      <h1 className="text-2xl font-black text-sea-900">{mode === "reset" ? t.auth.resetTitle : t.auth.loginTitle}</h1>
      <div>
        <label className="label">{mode === "password" ? t.auth.identifier : t.auth.phone}</label>
        <input className="field" dir="ltr" value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" required maxLength={190} />
      </div>
      {mode !== "password" && (
        <div>
          <label className="label">{t.auth.otp}</label>
          <div className="flex gap-2">
            <input className="field" dir="ltr" inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} required maxLength={6} autoComplete="one-time-code" />
            <OtpButton phone={identifier} purpose={mode === "reset" ? "reset" : "login"} />
          </div>
        </div>
      )}
      {mode !== "otp" && (
        <div>
          <label className="label">{mode === "reset" ? t.auth.newPassword : t.auth.password}</label>
          <input
            className="field"
            dir="ltr"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "reset" ? "new-password" : "current-password"}
            required
            minLength={mode === "reset" ? 8 : 1}
            maxLength={128}
          />
        </div>
      )}
      {err && <p className="rounded-lg bg-mars-100 px-3 py-2 text-sm text-mars-600">{err}</p>}
      {ok && <p className="rounded-lg bg-sea-50 px-3 py-2 text-sm text-sea-700">{ok}</p>}
      <button className="btn-primary w-full" disabled={busy}>
        {mode === "reset" ? t.common.save : t.auth.submitLogin}
      </button>
      {sms && (
        <div className="flex flex-wrap justify-between gap-2 text-sm">
          <button type="button" className="text-sea-600 hover:underline" onClick={() => setMode(mode === "otp" ? "password" : "otp")}>
            {mode === "otp" ? t.auth.loginWithPassword : t.auth.loginWithOtp}
          </button>
          <button type="button" className="text-sea-600 hover:underline" onClick={() => setMode("reset")}>
            {t.auth.forgot}
          </button>
        </div>
      )}
      <p className="text-center text-sm text-ink/60">
        {t.auth.noAccount}{" "}
        <Link href={`/${locale}/register`} className="font-semibold text-sea-600 hover:underline">
          {t.nav.register}
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm() {
  const { t, locale, boot } = useApp();
  const { setUser } = useAuth();
  const router = useRouter();
  const sp = useSearchParams();
  const errText = useErrorText();
  const bizCats = boot.categories.filter((c) => c.is_business);
  const [type, setType] = useState<"user" | "business">(sp.get("type") === "business" && boot.features.business_registration ? "business" : "user");
  const [f, setF] = useState({ name: "", phone: "", email: "", password: "", otp_code: "" });
  const [b, setB] = useState({
    name_fa: "",
    name_en: "",
    category_id: bizCats[0]?.id ?? 0,
    city_id: boot.cities[0]?.id ?? 0,
    address_fa: "",
    phone: "",
    has_delivery: false,
    delivery_scope: "city",
    fast_delivery: false,
  });
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const sms = boot.features.sms_verification;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    if (type === "business" && !pos) {
      setErr(t.admin.pickLocation);
      return;
    }
    setBusy(true);
    try {
      const r = await api<{ user: User }>("/api/auth/register", "POST", {
        ...f,
        email: f.email || undefined,
        otp_code: sms ? f.otp_code : undefined,
        account_type: type,
        business: type === "business" ? { ...b, lat: pos!.lat, lng: pos!.lng } : undefined,
      });
      setUser(r.user);
      router.push(homeFor(r.user, locale));
      router.refresh();
    } catch (e2) {
      setErr(errText(e2));
    } finally {
      setBusy(false);
    }
  };

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <form onSubmit={submit} className="card mx-auto w-full max-w-2xl space-y-5 p-6 sm:p-8">
      <h1 className="text-2xl font-black text-sea-900">{t.auth.registerTitle}</h1>
      {boot.features.business_registration && (
        <div>
          <div className="label">{t.auth.accountType}</div>
          <div className="grid grid-cols-2 gap-2">
            {(["user", "business"] as const).map((k) => (
              <button
                type="button"
                key={k}
                onClick={() => setType(k)}
                className={cls("rounded-xl border-2 p-3 text-sm font-semibold transition", type === k ? "border-sea-500 bg-sea-50 text-sea-700" : "border-sand-300 bg-white")}
              >
                {k === "user" ? `🙂 ${t.auth.typeUser}` : `🏪 ${t.auth.typeBusiness}`}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">{t.auth.name}</label>
          <input className="field" value={f.name} onChange={set("name")} required minLength={2} maxLength={120} autoComplete="name" />
        </div>
        <div>
          <label className="label">{t.auth.phone}</label>
          <input className="field" dir="ltr" value={f.phone} onChange={set("phone")} required placeholder="09xxxxxxxxx" autoComplete="tel" inputMode="tel" />
        </div>
        <div>
          <label className="label">
            {t.auth.email} <span className="text-ink/40">({t.common.optional})</span>
          </label>
          <input className="field" dir="ltr" type="email" value={f.email} onChange={set("email")} autoComplete="email" />
        </div>
        <div>
          <label className="label">
            {t.auth.password} <span className="text-ink/40">({t.auth.passwordHint})</span>
          </label>
          <input className="field" dir="ltr" type="password" value={f.password} onChange={set("password")} required minLength={8} maxLength={128} autoComplete="new-password" />
        </div>
        {sms && (
          <div className="sm:col-span-2">
            <label className="label">{t.auth.otp}</label>
            <div className="flex gap-2">
              <input className="field" dir="ltr" inputMode="numeric" value={f.otp_code} onChange={set("otp_code")} required maxLength={6} autoComplete="one-time-code" />
              <OtpButton phone={f.phone} purpose="register" />
            </div>
          </div>
        )}
      </div>

      {type === "business" && (
        <fieldset className="space-y-4 rounded-2xl border border-sand-300 p-4">
          <legend className="px-2 font-bold text-sea-600">{t.auth.businessInfo}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">{t.auth.businessName}</label>
              <input className="field" value={b.name_fa} onChange={(e) => setB({ ...b, name_fa: e.target.value })} required minLength={2} maxLength={160} />
            </div>
            <div>
              <label className="label">
                {t.auth.businessNameEn} <span className="text-ink/40">({t.common.optional})</span>
              </label>
              <input className="field" dir="ltr" value={b.name_en} onChange={(e) => setB({ ...b, name_en: e.target.value })} maxLength={160} />
            </div>
            <div>
              <label className="label">{t.common.category}</label>
              <select className="field" value={b.category_id} onChange={(e) => setB({ ...b, category_id: Number(e.target.value) })}>
                {bizCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.parent_id ? `${loc(boot.categories.find((x) => x.id === c.parent_id), "name", locale)} › ` : ""}
                    {loc(c, "name", locale)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">{t.common.city}</label>
              <select className="field" value={b.city_id} onChange={(e) => setB({ ...b, city_id: Number(e.target.value) })}>
                {boot.cities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {loc(c, "name", locale)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">{t.common.address}</label>
              <input className="field" value={b.address_fa} onChange={(e) => setB({ ...b, address_fa: e.target.value })} maxLength={500} />
            </div>
            <div>
              <label className="label">{t.common.phone}</label>
              <input className="field" dir="ltr" value={b.phone} onChange={(e) => setB({ ...b, phone: e.target.value })} maxLength={40} />
            </div>
          </div>
          <div className="space-y-2 rounded-xl bg-sand-100 p-3">
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" checked={b.has_delivery} onChange={(e) => setB({ ...b, has_delivery: e.target.checked })} />
              🛵 {t.auth.hasDelivery}
            </label>
            {b.has_delivery && (
              <div className="grid gap-3 sm:grid-cols-2">
                <select className="field" value={b.delivery_scope} onChange={(e) => setB({ ...b, delivery_scope: e.target.value })} aria-label={t.auth.deliveryScope}>
                  <option value="city">{t.place.deliveryCity}</option>
                  <option value="nearby">{t.place.deliveryNearby}</option>
                </select>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={b.fast_delivery} onChange={(e) => setB({ ...b, fast_delivery: e.target.checked })} />⚡ {t.auth.fastDelivery}
                </label>
              </div>
            )}
          </div>
          <div>
            <div className="label">{t.auth.businessLocation}</div>
            <LocationPicker lat={pos?.lat} lng={pos?.lng} onChange={(lat, lng) => setPos({ lat, lng })} />
          </div>
        </fieldset>
      )}

      {err && <p className="rounded-lg bg-mars-100 px-3 py-2 text-sm text-mars-600">{err}</p>}
      <button className="btn-primary w-full" disabled={busy}>
        {t.auth.submitRegister}
      </button>
      <p className="text-center text-sm text-ink/60">
        {t.auth.haveAccount}{" "}
        <Link href={`/${locale}/login`} className="font-semibold text-sea-600 hover:underline">
          {t.nav.login}
        </Link>
      </p>
    </form>
  );
}
