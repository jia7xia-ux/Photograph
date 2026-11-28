import Link from "next/link";
import { requireAdmin } from "@/lib/auth/admin";
import { listBookings } from "@/lib/data/admin";
import { PageTitle, StatusBadge } from "@/components/admin/ui";
import { formatSGD } from "@/lib/pricing/calculate-price";
import { formatDateLong } from "@/lib/time";
import { BOOKING_STATUSES, STATUS_LABELS, bookingLabel } from "@/types";

export default async function BookingsPage({ searchParams }: { searchParams: { q?: string; status?: string; date?: string } }) {
  const { db } = await requireAdmin();
  const rows = await listBookings(db, searchParams);
  return (
    <>
      <PageTitle aside={<Link href="/admin/bookings/new" className="btn px-6">New booking</Link>}>Bookings</PageTitle>
      <form className="mb-6 flex flex-wrap gap-2" method="get">
        <input name="q" defaultValue={searchParams.q} placeholder="Name or number" className="field max-w-[220px]" aria-label="Name or booking number" />
        <input name="date" type="date" defaultValue={searchParams.date} className="field max-w-[180px]" aria-label="Date" />
        <select name="status" defaultValue={searchParams.status ?? ""} className="field max-w-[200px]" aria-label="Status">
          <option value="">All statuses</option>
          {BOOKING_STATUSES.map((s) => (
            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
          ))}
        </select>
        <button className="btn px-6" type="submit">Filter</button>
        <Link href="/admin/bookings" className="btn-line px-6">Clear</Link>
      </form>

      {rows.length === 0 ? (
        <p className="text-sm text-ink-muted">No bookings found.</p>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead className="border-b border-ink/10 text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-normal">Number</th>
                <th className="px-4 py-3 font-normal">Customer</th>
                <th className="px-4 py-3 font-normal">Shoot</th>
                <th className="px-4 py-3 text-right font-normal">Estimate</th>
                <th className="px-4 py-3 text-right font-normal">Charged</th>
                <th className="px-4 py-3 font-normal">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/5">
              {rows.map((b) => (
                <tr key={b.id} className="hover:bg-cream">
                  <td className="px-4 py-3">
                    <Link href={`/admin/bookings/${b.id}`} className="font-medium underline-offset-4 hover:underline">{b.booking_number}</Link>
                  </td>
                  <td className="px-4 py-3">{b.customer_name ?? <span className="text-ink-muted">{b.customer_notes ? bookingLabel(b) : "—"}</span>}{b.whatsapp && <div className="text-xs text-ink-muted">{b.whatsapp}</div>}</td>
                  <td className="whitespace-nowrap px-4 py-3">{formatDateLong(b.booking_date)} · {String(b.time_slot).slice(0, 5)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-ink-muted">{formatSGD(Number(b.total_price))}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{b.actual_amount === null ? "—" : formatSGD(Number(b.actual_amount))}</td>
                  <td className="px-4 py-3"><StatusBadge status={b.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
