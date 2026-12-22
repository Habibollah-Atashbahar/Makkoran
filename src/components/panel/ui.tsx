"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useApp, useAuth, useErrorText } from "@/components/providers";
import { api, upload } from "@/lib/client-api";
import { cls } from "@/lib/format";
import type { Role } from "@/lib/types";

/** Loads JSON from the API; `reload()` refetches. */
export function useLoad<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (!path) return;
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- start loading
    setLoading(true);
    api<T>(path)
      .then((d) => alive && (setData(d), setError(null)))
      .catch((e) => alive && setError(e))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [path, nonce]);
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data, error, loading, reload, setData };
}

/** Client-side guard for panel pages. */
export function RequireRole({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const { locale, t } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (ready && !user) router.replace(`/${locale}/login?next=${encodeURIComponent(pathname)}`);
  }, [ready, user, router, locale, pathname]);
  if (!ready || !user) return <Spinner />;
  if (!roles.includes(user.role)) {
    return <div className="container-x py-20 text-center text-mars-600">{t.auth.errors.forbidden}</div>;
  }
  return <>{children}</>;
}

export function Spinner() {
  return (
    <div className="grid place-items-center py-16">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-sea-100 border-t-sea-500" />
    </div>
  );
}

export function Tabs<K extends string>({ tabs, active, onChange }: { tabs: [K, string][]; active: K; onChange: (k: K) => void }) {
  return (
    <div className="-mx-1 flex gap-1 overflow-x-auto border-b border-sand-300 px-1 [scrollbar-width:none]">
      {tabs.map(([k, label]) => (
        <button
          key={k}
          onClick={() => onChange(k)}
          className={cls(
            "-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition",
            active === k ? "border-sea-500 text-sea-700" : "border-transparent text-ink/60 hover:text-sea-600",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function Notice({ kind = "info", children }: { kind?: "info" | "error" | "ok" | "warn"; children: React.ReactNode }) {
  const c = { info: "bg-sea-50 text-sea-700", error: "bg-mars-100 text-mars-600", ok: "bg-sea-50 text-sea-700", warn: "bg-sun-100 text-sun-600" }[kind];
  return <div className={cls("rounded-xl px-4 py-3 text-sm", c)}>{children}</div>;
}

export function StatusBadge({ status }: { status: string }) {
  const { t } = useApp();
  const map: Record<string, [string, string]> = {
    pending: [t.common.pending, "bg-sun-100 text-sun-600"],
    approved: [t.common.approved, "bg-sea-50 text-sea-700"],
    published: [t.common.published, "bg-sea-50 text-sea-700"],
    rejected: [t.common.rejected, "bg-mars-100 text-mars-600"],
    hidden: [t.common.hidden, "bg-sand-200 text-ink/60"],
    paid: ["✓", "bg-sea-50 text-sea-700"],
    failed: ["✕", "bg-mars-100 text-mars-600"],
  };
  const [label, color] = map[status] ?? [status, "bg-sand-200 text-ink/70"];
  return <span className={cls("badge", color)}>{label}</span>;
}

/** Uploads an image and returns its URL (default endpoint: admin generic upload). */
export function ImageField({
  value,
  onChange,
  endpoint = "/api/admin/upload",
  pick = "url",
  extract,
  compact,
}: {
  value: string | null | undefined;
  onChange: (url: string) => void;
  endpoint?: string;
  pick?: "url" | "thumb_url";
  extract?: (r: Record<string, Record<string, string>>) => string;
  compact?: boolean;
}) {
  const { t } = useApp();
  const errText = useErrorText();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className={cls("flex items-center gap-3", compact && "flex-col items-stretch gap-1")}>
      <div className={cls("grid shrink-0 place-items-center overflow-hidden rounded-xl bg-sand-200 text-xs text-ink/40", compact ? "h-20 w-20" : "h-16 w-24")}>
        {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : "—"}
      </div>
      <input
        ref={ref}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setBusy(true);
          setErr("");
          try {
            const r = await upload<Record<string, unknown>>(endpoint, f);
            onChange(extract ? extract(r as Record<string, Record<string, string>>) : String(r[pick] ?? ""));
          } catch (e2) {
            setErr(errText(e2));
          } finally {
            setBusy(false);
            if (ref.current) ref.current.value = "";
          }
        }}
      />
      <button type="button" className={cls("btn-outline btn-sm", compact && "!px-1 text-[10px]")} disabled={busy} onClick={() => ref.current?.click()}>
        {busy ? "…" : compact ? "📷" : t.common.chooseFile}
      </button>
      {value && !compact && (
        <button type="button" className="btn-ghost btn-sm text-mars-600" onClick={() => onChange("")}>
          ✕
        </button>
      )}
      {err && <span className="text-xs text-mars-600">{err}</span>}
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = "";
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[1000] flex items-start justify-center overflow-y-auto bg-sea-900/50 p-4 backdrop-blur-sm" role="dialog" aria-modal>
      <div className={cls("card my-8 w-full p-6", wide ? "max-w-4xl" : "max-w-2xl")}>
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-sea-900">{title}</h2>
          <button className="btn-ghost btn-sm" onClick={onClose} aria-label="close">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function PanelShell({ title, nav, children }: { title: string; nav: { href: string; label: string; exact?: boolean }[]; children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="container-x py-8">
      <h1 className="section-title mb-6">{title}</h1>
      <div className="grid gap-6 lg:grid-cols-[14rem_1fr]">
        <nav className="card flex gap-1 overflow-x-auto p-2 lg:flex-col lg:self-start [scrollbar-width:none]">
          {nav.map((n) => {
            const active = n.exact ? pathname === n.href : pathname.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={cls("rounded-xl px-3 py-2 text-sm font-medium whitespace-nowrap", active ? "bg-sea-500 text-white" : "text-ink/75 hover:bg-sand-100")}
              >
                {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
