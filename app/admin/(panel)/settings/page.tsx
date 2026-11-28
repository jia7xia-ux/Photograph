import { requireAdmin } from "@/lib/auth/admin";
import { PageTitle } from "@/components/admin/ui";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { settingsFromRows } from "@/lib/settings";

export default async function AdminSettingsPage() {
  const { db } = await requireAdmin();
  const { data, error } = await db.from("site_settings").select("key, value");
  if (error) throw error;
  return (
    <>
      <PageTitle>Settings</PageTitle>
      <SettingsForm initial={settingsFromRows(data)} />
    </>
  );
}
