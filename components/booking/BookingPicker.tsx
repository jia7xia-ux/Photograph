"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { monthGrid, sgToday } from "@/lib/time";
import { whatsappLink } from "@/lib/settings";
import type { SlotAvailability } from "@/types";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEK = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MAX_MONTHS_AHEAD = 6;

/** Calendar + time slots. "Book" opens WhatsApp with the chosen date and time. */
export function BookingPicker({ whatsapp }: { whatsapp: string }) {
  const today = sgToday();
  const ty = Number(today.slice(0, 4));
  const tm = Number(today.slice(5, 7));
  const [ym, setYm] = useState({ y: ty, m: tm });
  const [slots, setSlots] = useState<SlotAvailability[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [hint, setHint] = useState("");

  const ahead = (ym.y - ty) * 12 + (ym.m - tm);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    const mm = String(ym.m).padStart(2, "0");
    const last = new Date(Date.UTC(ym.y, ym.m, 0)).getUTCDate();
    try {
      const res = await fetch(`/api/availability?from=${ym.y}-${mm}-01&to=${ym.y}-${mm}-${last}`, { cache: "no-store" });
      if (!res.ok) throw new Error();
      setSlots(((await res.json()) as { slots: SlotAvailability[] }).slots);
    } catch {
      setFailed(true);
      setSlots([]);
    } finally {
      setLoading(false);
    }
  }, [ym]);

  useEffect(() => {
    load();
  }, [load]);

  const byDate = useMemo(() => {
    const m = new Map<string, SlotAvailability[]>();
    for (const s of slots) m.set(s.date, [...(m.get(s.date) ?? []), s]);
    return m;
  }, [slots]);
  const daySlots = date ? byDate.get(date) ?? [] : [];

  const move = (d: number) => {
    setYm(({ y, m }) => {
      const n = m + d;
      return n < 1 ? { y: y - 1, m: 12 } : n > 12 ? { y: y + 1, m: 1 } : { y, m: n };
    });
    setDate(null);
    setTime(null);
  };

  const dayLabel = date
    ? new Date(`${date}T00:00:00Z`).toLocaleDateString("en-SG", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" })
    : "Select a date";

  const href = date && time ? whatsappLink(whatsapp, `Hi DUDU7，我想预约拍摄：${date} ${time}`) : null;

  return (
    <>
      <div className="mx-auto mt-12 grid max-w-[720px] border border-line bg-white sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="border-b border-line p-[22px] sm:border-b-0 sm:border-r">
          <div className="mb-3 flex items-center justify-between">
            <button type="button" onClick={() => move(-1)} disabled={ahead <= 0} className="h-10 w-10 font-serif text-[26px] disabled:opacity-20" aria-label="Previous month">
              ‹
            </button>
            <b className="font-serif text-[22px] font-normal tracking-[.06em]" aria-live="polite">
              {MONTHS[ym.m - 1]} {ym.y}
            </b>
            <button type="button" onClick={() => move(1)} disabled={ahead >= MAX_MONTHS_AHEAD} className="h-10 w-10 font-serif text-[26px] disabled:opacity-20" aria-label="Next month">
              ›
            </button>
          </div>
          <div className="grid grid-cols-7 gap-0.5 text-center" aria-busy={loading}>
            {WEEK.map((w) => (
              <div key={w} className="pb-2 pt-1 text-[10px] uppercase tracking-[.12em] text-ink-muted">
                {w}
              </div>
            ))}
            {monthGrid(ym.y, ym.m).map((d, i) => {
              if (!d) return <div key={`p${i}`} />;
              const free = (byDate.get(d) ?? []).filter((s) => s.status === "available").length;
              return (
                <button
                  key={d}
                  type="button"
                  disabled={loading || !free}
                  aria-pressed={date === d}
                  aria-label={`${d}${free ? "" : ", unavailable"}`}
                  className={`cal-day ${free ? "has" : ""}`}
                  onClick={() => {
                    setDate(d);
                    setTime(null);
                    setHint("");
                  }}
                >
                  {Number(d.slice(8))}
                </button>
              );
            })}
          </div>
          {failed && (
            <p className="mt-3 text-sm text-ink-muted">
              Could not load the calendar.{" "}
              <button type="button" className="underline" onClick={load}>
                Try again
              </button>
            </p>
          )}
        </div>

        <div className="flex flex-col gap-4 p-[22px]">
          <div className="text-[11px] uppercase tracking-[.24em] text-ink-muted">{dayLabel}</div>
          <div className="flex flex-row flex-wrap gap-2 sm:flex-col">
            {(date ? daySlots : ["10:30", "14:00", "16:00"].map((slot) => ({ date: "", slot, status: "past" as const }))).map((s) => (
              <button
                key={s.slot}
                type="button"
                className={`slot-btn flex-1 sm:flex-none ${date ? "" : "idle"}`}
                disabled={!date || s.status !== "available"}
                aria-pressed={time === s.slot}
                onClick={() => {
                  setTime(s.slot);
                  setHint("");
                }}
              >
                <span>{s.slot}</span>
                {date && s.status !== "available" && <small className="text-[11px] text-ink-muted">{s.status === "booked" ? "booked" : "closed"}</small>}
              </button>
            ))}
          </div>
          <a
            href={href ?? "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="btn mt-auto w-full"
            onClick={(e) => {
              if (!href) {
                e.preventDefault();
                setHint("请先选日期和时间");
              }
            }}
          >
            Book
          </a>
          {hint && (
            <p role="alert" className="text-[13px] text-[#9b4a3a]">
              {hint}
            </p>
          )}
        </div>
      </div>
      <p className="mt-2.5 text-center text-[11px] text-ink-muted">Singapore time (GMT+8)</p>
    </>
  );
}
