import type { BookingStatus } from "@/types";

export interface AnalyticsBooking {
  id: string;
  booking_number: string;
  customer_name: string | null;
  customer_notes?: string | null;
  booking_date: string; // YYYY-MM-DD (shoot date, Singapore)
  time_slot: string; // HH:MM
  status: BookingStatus;
  duration: number;
  people_count: number;
  environment: "indoor" | "outdoor";
  props_snapshot: { name: string; price: number }[];
  total_price: number; // estimate at booking time
  actual_amount: number | null; // charged, once completed
}

export interface Bar {
  label: string;
  value: number;
  count?: number;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const cents = (n: number) => Math.round(n * 100);
const sum = (xs: number[]) => xs.reduce((s, x) => s + cents(x), 0) / 100;
const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((s, x) => s + cents(x), 0) / xs.length) / 100 : 0);

function shiftMonth(ym: string, d: number): string {
  const [y, m] = ym.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + d, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * Business figures from bookings. Money figures use only completed bookings
 * and the amount actually charged; the booking mix uses every booking that
 * was not cancelled.
 */
export function analyze(rows: AnalyticsBooking[], today: string) {
  const month = today.slice(0, 7);
  const lastMonth = shiftMonth(month, -1);
  const year = today.slice(0, 4);

  const done = rows.filter((r) => r.status === "completed" && r.actual_amount !== null);
  const live = rows.filter((r) => r.status !== "cancelled");
  const amt = (rs: AnalyticsBooking[]) => rs.map((r) => r.actual_amount as number);
  const inMonth = (ym: string) => done.filter((r) => r.booking_date.startsWith(ym));
  const inYear = done.filter((r) => r.booking_date.startsWith(year));

  const thisMonth = { revenue: sum(amt(inMonth(month))), shoots: inMonth(month).length };
  const prevMonth = { revenue: sum(amt(inMonth(lastMonth))), shoots: inMonth(lastMonth).length };
  const change = prevMonth.revenue > 0 ? Math.round(((cents(thisMonth.revenue) - cents(prevMonth.revenue)) * 100) / cents(prevMonth.revenue)) : null;

  const months: Bar[] = [];
  for (let i = 11; i >= 0; i--) {
    const ym = shiftMonth(month, -i);
    const rs = inMonth(ym);
    months.push({ label: `${MONTHS[Number(ym.slice(5)) - 1]}${ym.slice(5) === "01" || i === 11 ? ` ${ym.slice(2, 4)}` : ""}`, value: sum(amt(rs)), count: rs.length });
  }

  const toRecord = rows.filter((r) => r.status === "confirmed" && r.booking_date <= today).sort((a, b) => (a.booking_date + a.time_slot).localeCompare(b.booking_date + b.time_slot));
  const upcoming = rows.filter((r) => r.status === "confirmed" && r.booking_date > today).sort((a, b) => (a.booking_date + a.time_slot).localeCompare(b.booking_date + b.time_slot));

  const count = <K extends string | number>(keys: K[], f: (r: AnalyticsBooking) => K): Bar[] =>
    keys.map((k) => ({ label: String(k), value: live.filter((r) => f(r) === k).length }));
  const slots = Array.from(new Set(live.map((r) => r.time_slot))).sort();
  const propCounts = new Map<string, number>();
  for (const r of live) for (const p of r.props_snapshot ?? []) propCounts.set(p.name, (propCounts.get(p.name) ?? 0) + 1);

  const diffs = done.map((r) => (r.actual_amount as number) - r.total_price);
  const cancelled = rows.filter((r) => r.status === "cancelled").length;

  return {
    thisMonth: { ...thisMonth, average: avg(amt(inMonth(month))), change },
    thisYear: { revenue: sum(amt(inYear)), shoots: inYear.length, average: avg(amt(inYear)) },
    allTime: { revenue: sum(amt(done)), shoots: done.length, average: avg(amt(done)) },
    months,
    toRecord,
    upcoming,
    upcomingEstimate: sum(upcoming.map((r) => r.total_price)),
    mix: {
      total: live.length,
      environment: count(["indoor", "outdoor"], (r) => r.environment),
      people: count([1, 2, 3, 4], (r) => r.people_count),
      slots: count(slots, (r) => r.time_slot),
      props: Array.from(propCounts, ([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value),
      averageHours: live.length ? Math.round((live.reduce((s, r) => s + r.duration, 0) / live.length) * 10) / 10 : 0,
    },
    estimate: {
      averageDiff: avg(diffs),
      above: diffs.filter((d) => d > 0).length,
      below: diffs.filter((d) => d < 0).length,
      same: diffs.filter((d) => d === 0).length,
    },
    cancelled: { count: cancelled, rate: rows.length ? Math.round((cancelled / rows.length) * 100) : 0 },
  };
}

export type Analytics = ReturnType<typeof analyze>;
