import type { Metadata } from "next";
import { PriceInfo } from "@/components/pricing/PriceInfo";
import { Planner } from "@/components/pricing/Planner";
import { getPublicPricing, getSiteSettings } from "@/lib/data/public";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pricing" };

export default async function PricingPage() {
  const [pricing, settings] = await Promise.all([getPublicPricing(), getSiteSettings()]);
  return (
    <div className="pb-16 md:pb-0">
      <section className="wrap sec">
        <p className="eyebrow">Investment</p>
        <h1 className="h2">Pricing</h1>
        <div className="rule" />
        <PriceInfo pricing={pricing} settings={settings} />
      </section>
      <Planner pricing={pricing} />
    </div>
  );
}
