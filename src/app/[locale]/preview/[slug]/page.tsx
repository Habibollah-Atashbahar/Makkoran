import { headers } from "next/headers";
import { notFound } from "next/navigation";
import PlaceView from "@/components/site/PlaceView";
import { isLocale } from "@/i18n";
import type { PlaceDetail } from "@/lib/types";
import { Ctx } from "@/server/context";
import { previewPlace } from "@/server/handlers/public";

export const metadata = { robots: { index: false } };

/** Owners and admins see their page here before it is published. */
export default async function PreviewPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const ctx = new Ctx(new Request("http://internal/", { headers: { cookie: (await headers()).get("cookie") ?? "" } }));
  const d = await previewPlace(ctx, slug);
  if (!d) notFound();
  return <PlaceView d={JSON.parse(JSON.stringify(d)) as PlaceDetail} locale={isLocale(locale) ? locale : "fa"} />;
}
