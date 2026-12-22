import AdminPanel from "@/components/admin/AdminPanel";

export const metadata = { robots: { index: false } };

export default async function AdminPage({ params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug } = await params;
  return <AdminPanel section={slug?.[0]} id={slug?.[1]} />;
}
