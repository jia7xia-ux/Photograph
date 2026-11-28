import Link from "next/link";
import { requireAdmin } from "@/lib/auth/admin";
import { analyticsRows } from "@/lib/data/admin";
import { analyze } from "@/lib/analytics";
import { HBars, MonthBars } from "@/components/admin/Bars";
import { PageTitle } from "@/components/admin/ui";
import { formatSGD } from "@/lib/pricing/calculate-price";
import { formatDateLong, sgToday } from "@/lib/time";
import { bookingLabel } from "@/types";

const money = (n: number) => formatSGD(Math.round(n * 100) / 100);
const short = (n: number) => (n >= 1000 ? `$${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : `$${Math.round(n)}`);

export default async function Overview() {
  const { db } = await requireAdmin();
  const today = sgToday();
  const a = analyze(await analyticsRows(db), today);
  const monthName = new Date(`${today}T00:00:00Z`).toLocaleDateString("en-SG", { timeZone: "UTC", month: "long" });
  const pct = (v: number) => (a.mix.total ? `${v} · ${Math.round((v / a.mix.total) * 100)}%` : String(v));

  return (
    <>
      <PageTitle aside={<Link href="/admin/bookings/new" className="btn px-6">New booking</Link>}>Overview</PageTitle>

      {a.toRecord.length > 0 && (
        <section className="mb-6 rounded-xl border border-rose bg-rose-light p-5">
          <h2 className="mb-3 text-sm font-medium text-ink">
            {a.toRecord.length} shoot{a.toRecord.length > 1 ? "s" : ""} waiting for the amount charged
          </h2>
          <ul className="divide-y divide-rose/30">
            {a.toRecord.map((r) => (
              <li key={r.id}>
                <Link href={`/admin/bookings/${r.id}`} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm hover:text-ink">
                  <span className="text-ink">{bookingLabel(r)}</span>
                  <span className="text-ink-mid">{formatDateLong(r.booking_date)} · {r.time_slot}</span>
                  <span className="text-ink-muted">estimate {money(r.total_price)}</span>
                  <span className="font-medium text-rose underline underline-offset-4">Enter amount →</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label={`${monthName} revenue`} value={money(a.thisMonth.revenue)} sub={a.thisMonth.change === null ? "No revenue last month" : `${a.thisMonth.change >= 0 ? "+" : ""}${a.thisMonth.change}% vs last month`} />
        <Kpi label={`Shoots in ${monthName}`} value={String(a.thisMonth.shoots)} sub={`${a.upcoming.length} upcoming`} />
        <Kpi label={`${today.slice(0, 4)} revenue`} value={money(a.thisYear.revenue)} sub={`${a.thisYear.shoots} shoots`} />
        <Kpi label="Average per shoot" value={money(a.thisYear.average || a.allTime.average)} sub={a.thisYear.shoots ? `in ${today.slice(0, 4)}` : "all time"} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section className="card p-6">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-serif text-2xl">Revenue, last 12 months</h2>
            <span className="text-sm text-ink-muted">All time {money(a.allTime.revenue)} · {a.allTime.shoots} shoots</span>
          </div>
          <MonthBars items={a.months} format={short} />
          <p className="mt-4 text-xs text-ink-muted">By shoot date, from the amounts you entered after each shoot.</p>
        </section>

        <section className="card p-6">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <h2 className="font-serif text-2xl">Upcoming</h2>
            <span className="text-sm text-ink-muted">est. {money(a.upcomingEstimate)}</span>
          </div>
          {a.upcoming.length === 0 ? (
            <p className="text-sm text-ink-muted">No upcoming shoots.</p>
          ) : (
            <ul className="divide-y divide-line">
              {a.upcoming.slice(0, 8).map((r) => (
                <li key={r.id}>
                  <Link href={`/admin/bookings/${r.id}`} className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-ink">
                    <span className="min-w-0">
                      <span className="block truncate text-ink">{bookingLabel(r)}</span>
                      <span className="text-xs text-ink-muted">{formatDateLong(r.booking_date)} · {r.time_slot}</span>
                    </span>
                    <span className="whitespace-nowrap tabular-nums text-ink-mid">{money(r.total_price)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <h2 className="mb-3 mt-10 font-serif text-2xl">What customers book</h2>
      <p className="-mt-2 mb-4 text-sm text-ink-muted">{a.mix.total} bookings (not counting cancelled) · average {a.mix.averageHours}h · {a.cancelled.count} cancelled ({a.cancelled.rate}%)</p>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Panel title="Indoor / outdoor"><HBars items={a.mix.environment} format={pct} /></Panel>
        <Panel title="People"><HBars items={a.mix.people.map((p) => ({ ...p, label: p.label === "1" ? "1 person" : `${p.label} people` }))} format={pct} /></Panel>
        <Panel title="Time slots"><HBars items={a.mix.slots} format={pct} /></Panel>
        <Panel title="Props"><HBars items={a.mix.props} empty="No props booked yet." /></Panel>
      </div>

      <section className="card mt-4 grid grid-cols-1 gap-4 p-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div>
          <h2 className="font-serif text-2xl">Charged vs estimate</h2>
          <p className="mt-1 text-sm text-ink-muted">How the amount you entered compares with the calculator estimate at booking.</p>
        </div>
        <div className="flex flex-wrap gap-6 text-sm">
          <Stat k="Average difference" v={`${a.estimate.averageDiff > 0 ? "+" : ""}${money(a.estimate.averageDiff)}`} />
          <Stat k="Above" v={String(a.estimate.above)} />
          <Stat k="Same" v={String(a.estimate.same)} />
          <Stat k="Below" v={String(a.estimate.below)} />
        </div>
      </section>
    </>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="card p-5">
      <div className="label">{label}</div>
      <div className="mt-2 font-serif text-4xl font-light tabular-nums sm:text-5xl">{value}</div>
      <div className="mt-1 text-xs text-ink-muted">{sub}</div>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card p-5">
      <h3 className="label mb-4">{title}</h3>
      {children}
    </section>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <div className="label">{k}</div>
      <div className="mt-1 font-serif text-3xl font-light tabular-nums">{v}</div>
    </div>
  );
}
