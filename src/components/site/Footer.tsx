"use client";

import Link from "next/link";
import { useApp } from "@/components/providers";
import { loc, safeHref } from "@/lib/format";
import { Logo } from "./Header";

export default function Footer() {
  const { locale, t, boot } = useApp();
  const site = boot.site;
  const year = new Date().getFullYear();
  const insta = site.instagram ? `https://instagram.com/${site.instagram.replace(/^@/, "")}` : undefined;
  const tg = site.telegram ? `https://t.me/${site.telegram.replace(/^@/, "")}` : undefined;
  return (
    <footer className="mt-20 max-lg:pb-16 bg-sea-900 text-sand-100">
      <div className="h-3 bg-[linear-gradient(90deg,var(--color-sea-300),var(--color-sand-50),var(--color-sun-500))]" />
      <div className="container-x grid gap-10 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="inline-block rounded-2xl bg-sand-50 px-3 py-2">
            <Logo />
          </div>
          <p className="mt-4 max-w-md text-sm leading-7 text-sand-200/80">{site[`tagline_${locale}`]}</p>
        </div>
        <div>
          <h3 className="mb-3 font-bold text-sun-300">{t.nav.cities}</h3>
          <ul className="space-y-2 text-sm">
            {boot.cities.map((c) => (
              <li key={c.id}>
                <Link href={`/${locale}/city/${c.slug}`} className="text-sand-200/80 hover:text-white">
                  {loc(c, "name", locale)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="mb-3 font-bold text-sun-300">{t.about.contact}</h3>
          <ul className="space-y-2 text-sm text-sand-200/80">
            {site.contact_phone && (
              <li>
                <a href={`tel:${site.contact_phone}`} dir="ltr" className="hover:text-white">
                  {site.contact_phone}
                </a>
              </li>
            )}
            {site.contact_email && (
              <li>
                <a href={`mailto:${site.contact_email}`} className="hover:text-white">
                  {site.contact_email}
                </a>
              </li>
            )}
            {safeHref(insta) && (
              <li>
                <a href={insta} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                  Instagram
                </a>
              </li>
            )}
            {safeHref(tg) && (
              <li>
                <a href={tg} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                  Telegram
                </a>
              </li>
            )}
            <li>
              <Link href={`/${locale}/about`} className="hover:text-white">
                {t.nav.about}
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col items-center justify-between gap-2 py-5 text-xs text-sand-200/60 sm:flex-row">
          <span>
            © {year} {site[`name_${locale}`]} — {t.footer.rights}
          </span>
          <span>{t.footer.madeWith}</span>
        </div>
      </div>
    </footer>
  );
}
