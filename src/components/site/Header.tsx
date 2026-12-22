"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp, useAuth } from "@/components/providers";
import { cls } from "@/lib/format";

export function Logo({ className = "" }: { className?: string }) {
  const { locale, boot } = useApp();
  const name = boot.site[`name_${locale}`] || (locale === "fa" ? "راهنمای چابهار" : "Chabahar Guide");
  return (
    <Link href={`/${locale}`} className={cls("flex items-center gap-2.5 font-extrabold text-sea-900", className)}>
      <svg viewBox="0 0 64 64" className="h-9 w-9 shrink-0" aria-hidden>
        <rect width="64" height="64" rx="16" fill="#7EC4DB" />
        <path d="M0 34 Q8 28 16 34 T32 34 T48 34 T64 34 V44 H0 Z" fill="#F3F5F4" />
        <path d="M0 40 Q8 36 16 40 T32 40 T48 40 T64 40 V64 H0 Z" fill="#2C7A96" opacity=".35" />
        <path d="M0 48 Q16 42 32 48 T64 48 V64 H0 Z" fill="#E8D4A2" />
      </svg>
      <span className="text-lg leading-tight">{name}</span>
    </Link>
  );
}

export default function Header() {
  const { locale, t } = useApp();
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [userMenu, setUserMenu] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- close menus on navigation
    setOpen(false);
    setUserMenu(false);
  }, [pathname]);

  const links = [
    { href: `/${locale}`, label: t.nav.home },
    { href: `/${locale}/explore`, label: t.nav.explore },
    { href: `/${locale}/map`, label: t.nav.map },
    { href: `/${locale}/photos`, label: t.nav.gallery },
    { href: `/${locale}/culture`, label: t.nav.culture },
    { href: `/${locale}/about`, label: t.nav.about },
  ];

  const other = locale === "fa" ? "en" : "fa";
  const switchHref = `/${other}${pathname.replace(/^\/(fa|en)/, "")}`;
  const onSwitch = () => {
    document.cookie = `cg_locale=${other}; path=/; max-age=31536000; samesite=lax`;
  };

  const panelLinks = user
    ? [
        { href: `/${locale}/account`, label: t.nav.account },
        ...(user.role === "business" || user.role === "admin" ? [{ href: `/${locale}/business`, label: t.nav.business }] : []),
        ...(user.role === "admin" ? [{ href: `/${locale}/admin`, label: t.nav.admin }] : []),
      ]
    : [];

  const isActive = (href: string) => (href === `/${locale}` ? pathname === href : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-40 border-b border-sand-200/70 bg-sand-50/85 backdrop-blur-md">
      <div className="container-x flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav className="hidden items-center gap-1 lg:flex" aria-label="main">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cls(
                "rounded-xl px-3 py-2 text-sm font-medium transition",
                isActive(l.href) ? "bg-sea-500 text-white" : "text-ink/75 hover:bg-sand-200/60 hover:text-sea-700",
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link href={switchHref} onClick={onSwitch} className="btn-ghost btn-sm font-bold" hrefLang={other}>
            {other === "en" ? "EN" : "فا"}
          </Link>
          {user ? (
            <div className="relative">
              <button className="btn-outline btn-sm" onClick={() => setUserMenu((v) => !v)} aria-expanded={userMenu}>
                <span className="grid h-6 w-6 place-items-center overflow-hidden rounded-full bg-sun-500 text-xs font-bold text-ink">
                  {user.avatar ? <img src={user.avatar} alt="" className="h-full w-full object-cover" /> : user.name.slice(0, 1)}
                </span>
                <span className="hidden max-w-28 truncate sm:inline">{user.name}</span>
              </button>
              {userMenu && (
                <div className="card absolute end-0 top-11 z-50 w-52 overflow-hidden p-1.5">
                  {panelLinks.map((l) => (
                    <Link key={l.href} href={l.href} className="block rounded-lg px-3 py-2 text-sm hover:bg-sand-100">
                      {l.label}
                    </Link>
                  ))}
                  <button
                    className="block w-full rounded-lg px-3 py-2 text-start text-sm text-mars-600 hover:bg-mars-100"
                    onClick={async () => {
                      await logout();
                      router.push(`/${locale}`);
                      router.refresh();
                    }}
                  >
                    {t.nav.logout}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link href={`/${locale}/login`} className="btn-primary btn-sm">
              {t.nav.login}
            </Link>
          )}
          <button className="btn-ghost btn-sm lg:hidden" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={t.nav.menu}>
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-sand-200 bg-sand-50 lg:hidden" aria-label="mobile">
          <div className="container-x grid gap-1 py-3">
            {[...links, ...panelLinks].map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={cls("rounded-xl px-3 py-2.5 text-sm font-medium", isActive(l.href) ? "bg-sea-500 text-white" : "hover:bg-sand-200/60")}
              >
                {l.label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
