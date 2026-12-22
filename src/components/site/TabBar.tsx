"use client";

import { Compass, House, Images, Map as MapIcon, User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp, useAuth } from "@/components/providers";
import { cls } from "@/lib/format";

/** Bottom navigation on phones, within thumb reach. */
export default function TabBar() {
  const { locale, t } = useApp();
  const { user } = useAuth();
  const path = usePathname();
  const home = `/${locale}`;
  const tabs = [
    { href: home, label: t.nav.home, Icon: House },
    { href: `${home}/explore`, label: t.nav.explore, Icon: Compass },
    { href: `${home}/map`, label: t.nav.map, Icon: MapIcon },
    { href: `${home}/photos`, label: t.nav.gallery, Icon: Images },
    { href: user ? `${home}/account` : `${home}/login`, label: user ? t.nav.account : t.nav.login, Icon: User },
  ];
  return (
    <nav aria-label={t.nav.menu} className="fixed inset-x-0 bottom-0 z-40 border-t border-sand-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <ul className="grid grid-cols-5">
        {tabs.map(({ href, label, Icon }) => {
          const on = href === home ? path === home : path.startsWith(href);
          return (
            <li key={href}>
              <Link href={href} aria-current={on ? "page" : undefined} className={cls("flex h-14 flex-col items-center justify-center gap-0.5 text-[11px]", on ? "font-bold text-sea-600" : "text-ink/65")}>
                <Icon className="h-5 w-5" strokeWidth={on ? 2.2 : 1.7} aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
