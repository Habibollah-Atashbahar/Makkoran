import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDict, isLocale, type Locale } from "@/i18n";
import { loc } from "@/lib/format";
import { getArticle } from "@/lib/server-api";


export const generateStaticParams = () => [];

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale: l, slug } = await params;
  const d = await getArticle(slug);
  const locale: Locale = isLocale(l) ? l : "fa";
  return d ? { title: loc(d.article, "title", locale), description: loc(d.article, "summary", locale) } : {};
}

export default async function CultureArticlePage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale: l, slug } = await params;
  const locale: Locale = isLocale(l) ? l : "fa";
  const t = getDict(locale);
  const d = await getArticle(slug);
  if (!d) notFound();
  const a = d.article;
  return (
    <article className="container-x max-w-3xl py-10">
      <Link href={`/${locale}/culture${d.city ? `?city=${d.city.slug}` : ""}`} className="text-sm text-sea-600 hover:underline">
        <span className="inline-block ltr:rotate-180">→</span> {t.culture.title}
      </Link>
      <h1 className="mt-3 text-3xl font-black text-sea-900 sm:text-4xl">{loc(a, "title", locale)}</h1>
      {a.cover_image && <img src={a.cover_image} alt="" className="mt-6 w-full rounded-3xl object-cover" />}
      <p className="prose-text mt-6 text-lg">{loc(a, "body", locale)}</p>
    </article>
  );
}
