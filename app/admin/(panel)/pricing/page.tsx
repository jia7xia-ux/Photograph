import { requireAdmin } from "@/lib/auth/admin";
import { PageTitle } from "@/components/admin/ui";
import { PricingForm } from "@/components/admin/PricingForm";

export default async function AdminPricingPage() {
  const { db } = await requireAdmin();
  const { data, error } = await db.from("pricing_config").select("config_key, config_value");
  if (error) throw error;
  const initial = Object.fromEntries(data.map((r) => [r.config_key, Number(r.config_value)]));
  return (
    <>
      <PageTitle>Pricing</PageTitle>
      <PricingForm initial={initial} />
    </>
  );
}
