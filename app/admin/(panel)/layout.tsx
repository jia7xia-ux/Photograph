import { AdminNav } from "@/components/admin/AdminNav";
import { requireAdmin } from "@/lib/auth/admin";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireAdmin();
  return (
    <>
      <AdminNav email={user.email ?? ""} />
      <div className="mx-auto max-w-7xl px-5 py-8">{children}</div>
    </>
  );
}
