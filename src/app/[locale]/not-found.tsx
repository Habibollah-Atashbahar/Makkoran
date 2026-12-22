"use client";

import Link from "next/link";
import { useApp } from "@/components/providers";

export default function NotFound() {
  const { t, locale } = useApp();
  return (
    <div className="container-x grid place-items-center py-24 text-center">
      <div className="text-7xl">🏜️</div>
      <h1 className="mt-4 text-3xl font-black text-sea-900">{t.notFound.title}</h1>
      <p className="mt-2 text-ink/60">{t.notFound.text}</p>
      <Link href={`/${locale}`} className="btn-primary mt-6">
        {t.nav.home}
      </Link>
    </div>
  );
}
