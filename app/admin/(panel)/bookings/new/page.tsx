import Link from "next/link";
import { requireAdmin } from "@/lib/auth/admin";
import { getPublicPricing, getSlots } from "@/lib/data/public";
import { PageTitle } from "@/components/admin/ui";
import { NewBookingForm } from "@/components/admin/NewBookingForm";
import { isValidIsoDate } from "@/lib/time";

export default async function NewBookingPage({ searchParams }: { searchParams: { date?: string; slot?: string } }) {
  await requireAdmin();
  const [pricing, slots] = await Promise.all([getPublicPricing(), getSlots()]);
  return (
    <>
      <Link href="/admin/bookings" className="text-sm text-ink-muted hover:text-ink">← Bookings</Link>
      <PageTitle>New booking</PageTitle>
      <p className="-mt-3 mb-6 text-sm text-ink-muted">Enter a booking once the customer has paid the deposit on WhatsApp.</p>
      <NewBookingForm
        pricing={pricing}
        slots={slots}
        initialDate={searchParams.date && isValidIsoDate(searchParams.date) ? searchParams.date : undefined}
        initialSlot={searchParams.slot}
      />
    </>
  );
}
