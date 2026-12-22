import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import localFont from "next/font/local";
import "leaflet/dist/leaflet.css";
import "../globals.css";
import { Providers } from "@/components/providers";
import Header from "@/components/site/Header";
import Footer from "@/components/site/Footer";
import TabBar from "@/components/site/TabBar";
import { dirOf, getDict, isLocale } from "@/i18n";
import { getBootstrap } from "@/lib/server-api";
import { siteUrl } from "@/server/context";

const fa = localFont({ src: "../../fonts/vazirmatn-arabic-wght-normal.woff2", weight: "100 900", variable: "--font-fa", adjustFontFallback: false });
const latin = localFont({ src: "../../fonts/vazirmatn-latin-wght-normal.woff2", weight: "100 900", variable: "--font-latin", adjustFontFallback: false });

// Pages are generated on the first visit, served from the CDN, and refreshed at once after an edit in a panel.
export const revalidate = 600;

export function generateStaticParams() {
  return []; // nothing is rendered at build time, so a build never depends on content
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const l = isLocale(locale) ? locale : "fa";
  const boot = await getBootstrap();
  const name = boot.site[`name_${l}`] || "Chabahar Guide";
  const tagline = boot.site[`tagline_${l}`] || "";
  const base = siteUrl();
  return {
    metadataBase: new URL(base),
    title: { default: name, template: `%s | ${name}` },
    description: tagline,
    alternates: { languages: { fa: "/fa", en: "/en" } },
    openGraph: { siteName: name, locale: l === "fa" ? "fa_IR" : "en_US", type: "website" },
    icons: { icon: "/icon.svg" },
    manifest: "/manifest.webmanifest",
  };
}

export const viewport: Viewport = {
  themeColor: "#7ec4db",
  width: "device-width",
  initialScale: 1,
};

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = getDict(locale);
  const boot = await getBootstrap();
  return (
    <html lang={locale} dir={dirOf(locale)} className={`${fa.variable} ${latin.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <Providers locale={locale} dict={dict} boot={boot}>
          <a href="#content" className="skip-link">
            {dict.nav.skip}
          </a>
          <Header />
          <main id="content" className="flex-1">
            {children}
          </main>
          <Footer />
          <TabBar />
        </Providers>
        {process.env.VERCEL && (
          <>
            <Analytics />
            <SpeedInsights />
          </>
        )}
      </body>
    </html>
  );
}
