"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminApi } from "./api";

const FIELDS: { key: string; label: string; unit: string }[] = [
  { key: "base_hourly_rate", label: "Base rate (1 person)", unit: "S$ / hour" },
  { key: "people_surcharge_1", label: "1 person surcharge", unit: "S$ / hour" },
  { key: "people_surcharge_2", label: "2 people surcharge", unit: "S$ / hour" },
  { key: "people_surcharge_3", label: "3 people surcharge", unit: "S$ / hour" },
  { key: "people_surcharge_4", label: "4 people surcharge", unit: "S$ / hour" },
  { key: "indoor_surcharge", label: "Indoor surcharge", unit: "S$ / hour" },
  { key: "outdoor_surcharge", label: "Outdoor surcharge", unit: "S$ / hour" },
  { key: "deposit_amount", label: "Deposit", unit: "S$" },
  { key: "minimum_duration", label: "Minimum duration", unit: "hours" },
  { key: "maximum_duration", label: "Maximum duration", unit: "hours" },
  { key: "duration_step", label: "Duration step", unit: "hours" },
];

export function PricingForm({ initial }: { initial: Record<string, number> }) {
  const router = useRouter();
  const [values, setValues] = useState(() => Object.fromEntries(FIELDS.map((f) => [f.key, String(initial[f.key] ?? "")])));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const body = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, Number(v)]));
    const r = await adminApi("/api/admin/pricing", "PUT", body);
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: "Saved. New requests use these prices; existing bookings keep theirs." } : { ok: false, text: r.error });
    if (r.ok) router.refresh();
  }

  return (
    <form onSubmit={save} className="card max-w-2xl space-y-4 p-6">
      {FIELDS.map((f) => (
        <label key={f.key} className="grid grid-cols-[minmax(0,1fr)_140px_90px] items-center gap-3 text-sm">
          <span>{f.label}</span>
          <input
            className="field text-right"
            type="number"
            step={f.unit === "hours" ? "0.5" : "0.01"}
            min="0"
            value={values[f.key]}
            onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
            required
          />
          <span className="text-ink-muted">{f.unit}</span>
        </label>
      ))}
      {msg && <p role="status" className={`rounded-xl px-4 py-3 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-900" : "bg-rose-light"}`}>{msg.text}</p>}
      <button className="btn" disabled={busy} type="submit">Save prices</button>
    </form>
  );
}
