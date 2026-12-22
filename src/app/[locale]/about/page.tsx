import type { Metadata } from "next";
import { getDict, isLocale, type Locale } from "@/i18n";
import { safeHref } from "@/lib/format";
import { getBootstrap } from "@/lib/server-api";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: getDict(isLocale(locale) ? locale : "fa").about.title };
}

export default async function About({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "fa";
  const t = getDict(locale);
  const { site, developer: dev } = await getBootstrap();
  const handle = (base: string, v?: string) => (v ? (v.startsWith("https://") ? v : `${base}${v.replace(/^@/, "")}`) : undefined);
  const links: [string, string | undefined][] = [
    ["🌐 Website", safeHref(dev.website)],
    ["💻 GitHub", safeHref(handle("https://github.com/", dev.github))],
    ["💼 LinkedIn", safeHref(handle("https://linkedin.com/in/", dev.linkedin))],
    ["✈️ Telegram", safeHref(handle("https://t.me/", dev.telegram))],
    ["📸 Instagram", safeHref(handle("https://instagram.com/", dev.instagram))],
  ];
  return (
    <div className="container-x max-w-4xl py-12">
      <h1 className="section-title">{t.about.title}</h1>
      <p className="prose-text mt-4 text-lg">{site[`about_${locale}`]}</p>

      <section className="card mt-10 overflow-hidden">
        <div className="h-24 bg-[linear-gradient(120deg,var(--color-sea-300),var(--color-sand-50)_55%,var(--color-sun-500))]" />
        <div className="-mt-12 p-6 sm:p-8">
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-end">
            <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-3xl border-4 border-white bg-sand-200 text-3xl shadow-lg">
              {safeHref(dev.avatar) ? <img src={dev.avatar} alt="" className="h-full w-full object-cover" /> : "👨‍💻"}
            </div>
            <div>
              <div className="text-sm text-sea-600">{t.about.developer}</div>
              <h2 className="text-2xl font-black text-sea-900">{dev[`name_${locale}`]}</h2>
            </div>
          </div>
          <p className="prose-text mt-5">{dev[`bio_${locale}`]}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {dev.email && (
              <a className="chip" href={`mailto:${dev.email}`}>
                ✉️ {dev.email}
              </a>
            )}
            {dev.phone && (
              <a className="chip" href={`tel:${dev.phone}`} dir="ltr">
                📞 {dev.phone}
              </a>
            )}
            {links
              .filter(([, h]) => h)
              .map(([label, h]) => (
                <a key={label} className="chip" href={h} target="_blank" rel="noopener noreferrer">
                  {label}
                </a>
              ))}
          </div>
        </div>
      </section>
    </div>
  );
}
