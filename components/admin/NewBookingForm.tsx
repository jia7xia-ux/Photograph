"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { adminApi } from "./api";
import { calculatePrice, durationOptions, formatSGD } from "@/lib/pricing/calculate-price";
import { sgToday } from "@/lib/time";
import type { PublicPricing } from "@/types";

export function NewBookingForm({
  pricing,
  slots,
  initialDate,
  initialSlot,
}: {
  pricing: PublicPricing;
  slots: string[];
  initialDate?: string;
  initialSlot?: string;
}) {
  const router = useRouter();
  const durations = durationOptions(pricing.config);
  const [date, setDate] = useState(initialDate ?? "");
  const [slot, setSlot] = useState(initialSlot && slots.includes(initialSlot) ? initialSlot : slots[0] ?? "");
  const [duration, setDuration] = useState(durations[0] ?? 1.5);
  const [people, setPeople] = useState(1);
  const [env, setEnv] = useState<"indoor" | "outdoor">("indoor");
  const [props, setProps] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const price = useMemo(() => {
    try {
      return calculatePrice(pricing.config, pricing.props, { duration, peopleCount: people, environment: env, propIds: props });
    } catch {
      return null;
    }
  }, [pricing, duration, people, env, props]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await adminApi<{ id: string }>("/api/admin/bookings", "POST", {
      customerName: name,
      whatsapp: phone,
      date,
      slot,
      duration,
      peopleCount: people,
      environment: env,
      propIds: props,
      notes,
    });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    router.push(`/admin/bookings/${r.data.id}`);
    router.refresh();
  }

  const group = (label: string, children: React.ReactNode) => (
    <div>
      <div className="label mb-2">{label}</div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div className="card space-y-6 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="label mb-1 block">Date</span>
            <input type="date" className="field" min={sgToday()} value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <div>
            <div className="label mb-1">Time</div>
            <div className="flex gap-2">
              {slots.map((s) => (
                <button key={s} type="button" className="opt flex-1 px-2" aria-pressed={slot === s} onClick={() => setSlot(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
          <label className="block text-sm">
            <span className="label mb-1 block">Customer name</span>
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
          </label>
          <label className="block text-sm">
            <span className="label mb-1 block">WhatsApp</span>
            <input className="field" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="+65" required />
          </label>
        </div>
        {group(
          "Duration",
          durations.map((d) => (
            <button key={d} type="button" className="opt px-3" aria-pressed={duration === d} onClick={() => setDuration(d)}>
              {d}h
            </button>
          )),
        )}
        {group(
          "People",
          [1, 2, 3, 4].map((n) => (
            <button key={n} type="button" className="opt" aria-pressed={people === n} onClick={() => setPeople(n)}>
              {n}
            </button>
          )),
        )}
        {group(
          "Environment",
          (["indoor", "outdoor"] as const).map((v) => (
            <button key={v} type="button" className="opt capitalize" aria-pressed={env === v} onClick={() => setEnv(v)}>
              {v}
            </button>
          )),
        )}
        {group(
          "Props",
          pricing.props.map((p) => (
            <button
              key={p.id}
              type="button"
              className="opt"
              aria-pressed={props.includes(p.id)}
              onClick={() => setProps((x) => (x.includes(p.id) ? x.filter((i) => i !== p.id) : [...x, p.id]))}
            >
              {p.name} +{formatSGD(p.price)}
            </button>
          )),
        )}
        <label className="block text-sm">
          <span className="label mb-1 block">Notes</span>
          <textarea className="field min-h-[80px]" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
        </label>
      </div>

      <aside className="card h-fit space-y-4 p-6">
        <div className="label">Estimate</div>
        <div className="font-serif text-5xl font-light">{price ? formatSGD(price.total_price) : "—"}</div>
        {price && (
          <p className="text-sm text-ink-muted">
            Deposit {formatSGD(price.deposit_amount)}
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-lg bg-rose-light px-4 py-3 text-sm">
            {error}
          </p>
        )}
        <button className="btn w-full" type="submit" disabled={busy || !date || !slot}>
          {busy ? "Saving…" : "Save booking"}
        </button>
        <p className="text-xs text-ink-muted">Saving locks this time slot on the public calendar. The estimate is recalculated on the server from the current rates; you enter the amount actually charged after the shoot.</p>
      </aside>
    </form>
  );
}
