"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminApi } from "./api";
import { formatSGD } from "@/lib/pricing/calculate-price";
import type { BookingStatus } from "@/types";

interface Props {
  booking: { id: string; status: BookingStatus; estimate: number; actual: number | null; shootArrived: boolean };
}

export function BookingActions({ booking }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [amount, setAmount] = useState(String(booking.actual ?? booking.estimate));
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [editing, setEditing] = useState(false);
  const base = `/api/admin/bookings/${booking.id}`;

  async function run(path: string, body: unknown, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    setMsg(null);
    const r = await adminApi(path, "POST", body);
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: r.error });
    setMsg({ ok: true, text: "Saved." });
    setEditing(false);
    setNote("");
    router.refresh();
  }

  const amountForm = (label: string, path: string) => (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(path, { actualAmount: Number(amount), note: note || undefined });
      }}
    >
      <label className="block text-sm">
        <span className="label mb-1 block">Amount charged (S$)</span>
        <input className="field font-serif text-2xl" type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} required />
      </label>
      <p className="text-xs text-ink-muted">Estimate was {formatSGD(booking.estimate)}.</p>
      <label className="block text-sm">
        <span className="label mb-1 block">Note (optional)</span>
        <input className="field" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. extra 30 min" />
      </label>
      <button className="btn w-full" type="submit" disabled={busy}>
        {label}
      </button>
    </form>
  );

  return (
    <div className="card sticky top-20 space-y-6 p-6">
      {booking.status === "confirmed" && (
        <>
          <h2 className="font-serif text-2xl">After the shoot</h2>
          {booking.shootArrived ? (
            amountForm("Complete booking", `${base}/complete`)
          ) : (
            <p className="text-sm text-ink-muted">You can enter the amount charged from the shoot date.</p>
          )}
          <div className="space-y-2 border-t border-line pt-5">
            <label htmlFor="reason" className="label block">Cancel booking</label>
            <input id="reason" className="field" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder="Reason (optional)" />
            <button className="btn-line w-full" disabled={busy} onClick={() => run(`${base}/cancel`, { reason }, "Cancel this booking? The slot will be released.")}>
              Cancel booking
            </button>
          </div>
        </>
      )}

      {booking.status === "completed" && (
        <>
          <div>
            <div className="label">Amount charged</div>
            <div className="mt-1 font-serif text-5xl font-light">{formatSGD(booking.actual ?? 0)}</div>
          </div>
          {editing ? (
            amountForm("Save amount", `${base}/amount`)
          ) : (
            <button type="button" className="btn-line w-full" onClick={() => setEditing(true)}>
              Change amount
            </button>
          )}
        </>
      )}

      {booking.status === "cancelled" && <p className="text-sm text-ink-muted">This booking was cancelled. The slot is open again.</p>}

      {msg && (
        <p role="status" className={`rounded-lg px-4 py-3 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-900" : "bg-rose-light text-ink"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
