import { describe, expect, it } from "vitest";
import { analyze, type AnalyticsBooking } from "@/lib/analytics";

let n = 0;
const b = (o: Partial<AnalyticsBooking>): AnalyticsBooking => ({
  id: String(++n),
  booking_number: `D7-${n}`,
  customer_name: "C",
  booking_date: "2026-11-10",
  time_slot: "14:00",
  status: "completed",
  duration: 2,
  people_count: 1,
  environment: "indoor",
  props_snapshot: [],
  total_price: 100,
  actual_amount: 100,
  ...o,
});

const today = "2026-11-26";
const rows = [
  b({ booking_date: "2026-11-02", actual_amount: 120, total_price: 110, environment: "outdoor", props_snapshot: [{ name: "Sash", price: 3 }] }),
  b({ booking_date: "2026-11-20", actual_amount: 80.5, total_price: 75, time_slot: "10:30" }),
  b({ booking_date: "2026-10-15", actual_amount: 100, people_count: 2, props_snapshot: [{ name: "Sash", price: 3 }, { name: "Bouquet", price: 3 }] }),
  b({ booking_date: "2025-12-01", actual_amount: 50 }),
  b({ booking_date: "2026-11-25", status: "confirmed", actual_amount: null }), // shot, amount not entered
  b({ booking_date: "2026-11-30", status: "confirmed", actual_amount: null, total_price: 143 }),
  b({ booking_date: "2026-11-28", status: "cancelled", actual_amount: null }),
];

describe("analyze", () => {
  const a = analyze(rows, today);

  it("counts money from completed bookings only, using the actual amount", () => {
    expect(a.thisMonth).toMatchObject({ revenue: 200.5, shoots: 2, average: 100.25 });
    expect(a.thisMonth.change).toBe(101); // 200.5 vs 100 last month
    expect(a.thisYear).toMatchObject({ revenue: 300.5, shoots: 3 });
    expect(a.allTime).toMatchObject({ revenue: 350.5, shoots: 4 });
  });

  it("builds 12 months ending this month", () => {
    expect(a.months).toHaveLength(12);
    expect(a.months.at(-1)).toMatchObject({ value: 200.5, count: 2 });
    expect(a.months.at(-2)).toMatchObject({ value: 100, count: 1 });
    expect(a.months[0]).toMatchObject({ label: "Dec 25", value: 50 });
  });

  it("lists shoots waiting for an amount and upcoming shoots", () => {
    expect(a.toRecord.map((r) => r.booking_date)).toEqual(["2026-11-25"]);
    expect(a.upcoming.map((r) => r.booking_date)).toEqual(["2026-11-30"]);
    expect(a.upcomingEstimate).toBe(143);
  });

  it("describes the booking mix without cancelled bookings", () => {
    expect(a.mix.total).toBe(6);
    expect(a.mix.environment).toEqual([{ label: "indoor", value: 5 }, { label: "outdoor", value: 1 }]);
    expect(a.mix.people.find((p) => p.label === "2")?.value).toBe(1);
    expect(a.mix.props[0]).toEqual({ label: "Sash", value: 2 });
    expect(a.cancelled).toEqual({ count: 1, rate: 14 });
  });

  it("compares the amount charged with the estimate", () => {
    // diffs: +10, +5.5, 0, -50
    expect(a.estimate).toEqual({ averageDiff: -8.62, above: 2, below: 1, same: 1 });
  });

  it("handles no data", () => {
    const e = analyze([], today);
    expect(e.thisMonth).toMatchObject({ revenue: 0, shoots: 0, average: 0, change: null });
    expect(e.mix.averageHours).toBe(0);
  });
});
