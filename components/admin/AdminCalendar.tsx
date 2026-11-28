"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { adminApi } from "./api";
import { monthGrid, sgToday } from "@/lib/time";

interface Slot {
  date: string;
  slot: string;
  isOpen: boolean;
  note: string | null;
  booking: { id: string; booking_number: string; customer_name: string; status: string } | null;
}
interface MonthData {
  slots: string[];
  days: Slot[];
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function AdminCalendar() {
  const today = sgToday();
  const [ym, setYm] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) }));
  const [data, setData] = useState<MonthData | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await adminApi<MonthData>(`/api/admin/availability?year=${ym.y}&month=${ym.m}`);
    if (r.ok) setData(r.data);
    else setError(r.error);
  }, [ym]);

  useEffect(() => {
    setData(null);
    load();
  }, [load]);

  const move = (d: number) =>
    setYm(({ y, m }) => {
      const n = m + d;
      return n < 1 ? { y: y - 1, m: 12 } : n > 12 ? { y: y + 1, m: 1 } : { y, m: n };
    });

  async function toggle(s: Slot, open: boolean) {
    setBusy(true);
    setError(null);
    const r = await adminApi("/api/admin/availability", "PUT", { date: s.date, slot: s.slot, isOpen: open });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    load();
  }

  async function setDayAll(date: string, open: boolean) {
    if (!data) return;
    setBusy(true);
    setError(null);
    for (const s of data.days.filter((x) => x.date === date && !x.booking)) {
      const r = await adminApi("/api/admin/availability", "PUT", { date, slot: s.slot, isOpen: open });
      if (!r.ok) setError(r.error);
    }
    setBusy(false);
    load();
  }

  const byDate = new Map<string, Slot[]>();
  data?.days.forEach((s) => byDate.set(s.date, [...(byDate.get(s.date) ?? []), s]));
  const selected = day ? byDate.get(day) ?? [] : [];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="card p-5">
        <div className="mb-4 flex items-center justify-between">
          <button className="h-11 w-11 text-2xl" onClick={() => move(-1)} aria-label="Previous month">‹</button>
          <div className="font-serif text-2xl">{MONTHS[ym.m - 1]} {ym.y}</div>
          <button className="h-11 w-11 text-2xl" onClick={() => move(1)} aria-label="Next month">›</button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((w) => (
            <div key={w} className="label pb-1 text-[10px]">{w}</div>
          ))}
          {monthGrid(ym.y, ym.m).map((d, i) => {
            if (!d) return <div key={i} />;
            const slots = byDate.get(d) ?? [];
            return (
              <button
                key={d}
                onClick={() => setDay(d)}
                aria-pressed={day === d}
                className={`min-h-[72px] rounded-lg border p-1 text-left align-top ${day === d ? "border-rose bg-rose-light" : "border-ink/5 hover:border-rose/50"} ${d < today ? "opacity-40" : ""}`}
              >
                <div className="text-sm">{Number(d.slice(8))}</div>
                <div className="mt-1 flex flex-col gap-0.5">
                  {slots.map((s) => (
                    <span
                      key={s.slot}
                      className={`h-1.5 rounded-full ${s.booking ? (d < today ? "bg-ink-mid/50" : "bg-ink-mid") : d < today ? "bg-line" : !s.isOpen ? "bg-ink/10" : "bg-rose-mid"}`}
                      title={`${s.slot}`}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap gap-4 text-xs text-ink-muted">
          <Legend c="bg-rose-mid" t="Open" />
          <Legend c="bg-ink-mid" t="Booked" />
          <Legend c="bg-ink/10" t="Closed" />
        </div>
      </div>

      <div className="card p-5">
        {!day ? (
          <p className="text-sm text-ink-muted">Pick a day to see and change its slots.</p>
        ) : (
          <>
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="font-serif text-2xl">{day}</h2>
              {day >= today && (
                <div className="flex gap-2">
                  <button className="opt px-3 text-xs" disabled={busy} onClick={() => setDayAll(day, false)}>Close day</button>
                  <button className="opt px-3 text-xs" disabled={busy} onClick={() => setDayAll(day, true)}>Open day</button>
                </div>
              )}
            </div>
            <ul className="space-y-4">
              {selected.map((s) => (
                <li key={s.slot} className="rounded-xl border border-ink/10 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-serif text-2xl">{s.slot}</span>
                    {s.booking ? (
                      <span className="text-xs text-ink-muted">Booked</span>
                    ) : day >= today ? (
                      <button className="opt px-4 text-xs" aria-pressed={!s.isOpen} disabled={busy} onClick={() => toggle(s, !s.isOpen)}>
                        {s.isOpen ? "Close slot" : "Closed · reopen"}
                      </button>
                    ) : null}
                  </div>
                  {s.booking && (
                    <Link href={`/admin/bookings/${s.booking.id}`} className="mt-2 block text-sm underline">
                      {s.booking.customer_name}{s.booking.status === "completed" ? " · completed" : ""}
                    </Link>
                  )}
                  {!s.booking && s.isOpen && day >= today && (
                    <Link href={`/admin/bookings/new?date=${s.date}&slot=${s.slot}`} className="mt-2 inline-block text-sm text-rose underline underline-offset-4">
                      + New booking
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
        {error && <p role="alert" className="mt-4 rounded-xl bg-rose-light px-4 py-3 text-sm">{error}</p>}
      </div>
    </div>
  );
}

function Legend({ c, t }: { c: string; t: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-1.5 w-4 rounded-full ${c}`} />
      {t}
    </span>
  );
}
