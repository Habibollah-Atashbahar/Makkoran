"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useApp } from "@/components/providers";
import { date, loc, num, price } from "@/lib/format";
import type { Place } from "@/lib/types";
import { PlaceEditor, PlaceForm } from "./PlaceEditor";
import { Notice, PanelShell, RequireRole, Spinner, StatusBadge, useLoad } from "./ui";

function useNav() {
  const { t, locale } = useApp();
  return [
    { href: `/${locale}/business`, label: t.business.myPlaces, exact: true },
    { href: `/${locale}/business/new`, label: `+ ${t.business.newPlace}` },
    { href: `/${locale}/business/payments`, label: t.business.payments },
  ];
}

export function BusinessHome() {
  const { t, locale } = useApp();
  const nav = useNav();
  const { data } = useLoad<{ items: Place[] }>("/api/business/places");
  return (
    <RequireRole roles={["business", "admin"]}>
      <PanelShell title={t.business.title} nav={nav}>
        {!data ? (
          <Spinner />
        ) : data.items.length === 0 ? (
          <div className="card p-8 text-center">
            <p className="text-ink/60">{t.business.noPlaces}</p>
            <Link href={`/${locale}/business/new`} className="btn-primary mt-4">
              + {t.business.newPlace}
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {data.items.map((p) => (
              <Link key={p.id} href={`/${locale}/business/places/${p.id}`} className="card flex gap-4 p-4 transition hover:-translate-y-0.5">
                <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-sand-200">{p.cover_image && <img src={p.cover_image} alt="" className="h-full w-full object-cover" />}</div>
                <div className="min-w-0">
                  <div className="truncate font-extrabold text-sea-900">{loc(p, "name", locale)}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink/60">
                    <StatusBadge status={p.status} />
                    👁 {num(p.view_count, locale)}
                  </div>
                  {p.featured_until && new Date(p.featured_until) > new Date() && (
                    <div className="mt-1 text-xs text-sun-600">
                      ★ {t.business.featuredUntil} {date(p.featured_until, locale)}
                    </div>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </PanelShell>
    </RequireRole>
  );
}

export function BusinessNew() {
  const { t, locale } = useApp();
  const nav = useNav();
  const router = useRouter();
  return (
    <RequireRole roles={["business", "admin"]}>
      <PanelShell title={t.business.newPlace} nav={nav}>
        <PlaceForm mode="business" onSaved={(p) => router.push(`/${locale}/business/places/${p.id}`)} />
      </PanelShell>
    </RequireRole>
  );
}

export function BusinessPlace({ id }: { id: number }) {
  const { t } = useApp();
  const nav = useNav();
  return (
    <RequireRole roles={["business", "admin"]}>
      <PanelShell title={t.business.title} nav={nav}>
        <PlaceEditor id={id} mode="business" />
      </PanelShell>
    </RequireRole>
  );
}

type PaymentRow = { id: string; gateway: string; amount: number; status: string; ref_id: string | null; created_at: string; plan_fa: string | null; plan_en: string | null; place_fa: string | null; place_en: string | null };

export function BusinessPayments() {
  const { t, locale } = useApp();
  const nav = useNav();
  const sp = useSearchParams();
  const result = sp.get("result");
  const { data } = useLoad<{ items: PaymentRow[] }>("/api/business/payments");
  return (
    <RequireRole roles={["business", "admin"]}>
      <PanelShell title={t.business.payments} nav={nav}>
        <div className="space-y-4">
          {result === "success" && <Notice kind="ok">✓ {t.business.paySuccess}</Notice>}
          {result === "failed" && <Notice kind="error">{t.business.payFailed}</Notice>}
          {!data ? (
            <Spinner />
          ) : (
            <div className="card overflow-x-auto">
              <table className="w-full text-sm">
                <tbody>
                  {data.items.map((p) => (
                    <tr key={p.id} className="border-b border-sand-200 last:border-0">
                      <td className="px-4 py-3">{date(p.created_at, locale)}</td>
                      <td className="px-4 py-3">{locale === "en" ? p.place_en || p.place_fa : p.place_fa}</td>
                      <td className="px-4 py-3">{locale === "en" ? p.plan_en || p.plan_fa : p.plan_fa}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{price(p.amount, locale, t.common.toman)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={p.status} />
                      </td>
                      <td className="px-4 py-3 text-xs text-ink/50" dir="ltr">
                        {p.ref_id}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {data.items.length === 0 && <p className="p-6 text-center text-ink/50">{t.common.noResults}</p>}
            </div>
          )}
        </div>
      </PanelShell>
    </RequireRole>
  );
}
