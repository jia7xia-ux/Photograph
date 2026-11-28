import { requireAdmin } from "@/lib/auth/admin";
import { PageTitle } from "@/components/admin/ui";
import { PropsManager } from "@/components/admin/PropsManager";

export default async function AdminPropsPage() {
  const { db } = await requireAdmin();
  const { data, error } = await db.from("props").select("*").order("display_order");
  if (error) throw error;
  return (
    <>
      <PageTitle>Props</PageTitle>
      <PropsManager props={data} />
    </>
  );
}
