import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/admin";
import { getBookingDetail } from "@/lib/data/admin";
import { PageTitle, StatusBadge } from "@/components/admin/ui";
import { BookingActions } from "@/components/admin/BookingActions";
import { formatSGD } from "@/lib/pricing/calculate-price";
import { formatDateLong, formatDateTimeSG, sgToday } from "@/lib/time";
import { whatsappLink } from "@/lib/settings";

const ACTIONS: Record<string, string> = {
  booking_created: "Booking entered (deposit received)",
  booking_completed: "Shoot completed",
  booking_cancelled: "Cancelled",
  amount_updated: "Amount changed",
};

export default async function BookingDetailPage({ params }: { params: { id: string } }) {
  const { db } = await requireAdmin();
  const detail = await getBookingDetail(db, params.id);
  if (!detail) notFound();
  const { booking: b, events } = detail;
  const snap = b.price_snapshot as Record<string, number>;
  const wa = whatsappLink(b.whatsapp, `Hi ${b.customer_name}, this is DUDU7 about your booking on ${b.booking_date}.`);
  const estimate = Number(b.total_price);
  const actual = b.actual_amount === null ? null : Number(b.actual_amount);

  return (
    <>
      <Link href="/admin/bookings" className="text-sm text-ink-muted hover:text-ink">← Bookings</Link>
      <PageTitle aside={<StatusBadge status={b.status} />}>{b.customer_name}</PageTitle>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <section className="card grid gap-4 p-6 sm:grid-cols-2">
            <Info k="Date" v={formatDateLong(b.booking_date)} />
            <Info k="Time" v={String(b.time_slot).slice(0, 5)} />
            <Info k="WhatsApp" v={wa ? <a className="underline" href={wa} target="_blank" rel="noopener noreferrer">{b.whatsapp}</a> : b.whatsapp} />
            <Info k="Booking number" v={b.booking_number} />
            <Info k="Duration" v={`${Number(b.duration)}h`} />
            <Info k="People" v={String(b.people_count)} />
            <Info k="Environment" v={b.environment === "outdoor" ? "Outdoor" : "Indoor"} />
            <Info k="Props" v={b.props_snapshot.map((p) => p.name).join(", ") || "None"} />
            {b.customer_notes && <div className="sm:col-span-2"><Info k="Notes" v={<span className="whitespace-pre-line">{b.customer_notes}</span>} /></div>}
          </section>

          <section className="card p-6">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="font-serif text-2xl">Price</h2>
              {actual !== null && (
                <span className="text-sm text-ink-muted">
                  Charged <b className="font-serif text-2xl font-normal text-ink">{formatSGD(actual)}</b>
                  {actual !== estimate && <span> ({actual > estimate ? "+" : "−"}{formatSGD(Math.abs(Math.round((actual - estimate) * 100) / 100))} vs estimate)</span>}
                </span>
              )}
            </div>
            <dl className="space-y-2 text-sm">
              <Row k="Base Photography Fee" v={snap.base_fee} />
              <Row k="Additional People Fee" v={snap.people_fee} />
              <Row k="Outdoor Fee" v={snap.environment_fee} />
              <Row k="Props Fee" v={snap.props_fee} />
              <div className="border-t border-line pt-2"><Row k="Estimate at booking" v={estimate} strong /></div>
              <Row k="Deposit" v={Number(b.deposit_amount)} />
            </dl>
          </section>

          <section className="card p-6">
            <h2 className="mb-4 font-serif text-2xl">History</h2>
            <ol className="space-y-3 text-sm">
              {events.map((e) => (
                <li key={e.id} className="flex flex-wrap justify-between gap-2">
                  <span>
                    {ACTIONS[e.action] ?? e.action}
                    {e.new_value?.actual_amount !== undefined && <span className="text-ink-muted"> · {formatSGD(Number(e.new_value.actual_amount))}</span>}
                    {e.action === "amount_updated" && e.old_value?.actual_amount !== undefined && <span className="text-ink-muted"> (was {formatSGD(Number(e.old_value.actual_amount))})</span>}
                    {e.new_value?.note ? <span className="text-ink-muted"> · {String(e.new_value.note)}</span> : null}
                    {e.new_value?.reason ? <span className="text-ink-muted"> · {String(e.new_value.reason)}</span> : null}
                  </span>
                  <span className="text-ink-muted">{formatDateTimeSG(e.created_at)}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside>
          <BookingActions
            booking={{ id: b.id, status: b.status, estimate, actual, shootArrived: b.booking_date <= sgToday() }}
          />
        </aside>
      </div>
    </>
  );
}

function Info({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div>
      <div className="label">{k}</div>
      <div className="mt-1">{v}</div>
    </div>
  );
}

function Row({ k, v, strong }: { k: string; v: number; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${strong ? "text-ink" : "text-ink-mid"}`}>
      <dt>{k}</dt>
      <dd className="tabular-nums">{formatSGD(Number(v ?? 0))}</dd>
    </div>
  );
}
