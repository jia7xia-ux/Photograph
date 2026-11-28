import type { Metadata } from "next";
import { BookingPicker } from "@/components/booking/BookingPicker";
import { getSiteSettings } from "@/lib/data/public";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Booking" };

export default async function BookingPage() {
  const settings = await getSiteSettings();
  return (
    <section className="wrap sec">
      <p className="eyebrow">Schedule now</p>
      <h1 className="h2">Book your photo shoot</h1>
      <div className="rule" />
      <p className="lead">选好日期和时间，点 Book 在 WhatsApp 上和我确认。</p>
      <BookingPicker whatsapp={settings.whatsapp_number} />
    </section>
  );
}
