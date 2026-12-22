import { notFound } from "next/navigation";
import { BusinessPlace } from "@/components/panel/BusinessPanel";

export const metadata = { robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  return <BusinessPlace id={Number(id)} />;
}
