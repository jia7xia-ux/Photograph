import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { getSiteSettings } from "@/lib/data/public";
import { settingsFromRows } from "@/lib/settings";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSiteSettings().catch(() => settingsFromRows([]));
  return (
    <>
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter settings={settings} />
    </>
  );
}
