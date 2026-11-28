"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminApi } from "./api";
import { SETTING_KEYS, SETTING_LABELS, type SiteSettings } from "@/lib/settings";

const SHORT = new Set(["whatsapp_number", "xiaohongshu_id"]);

export function SettingsForm({ initial }: { initial: SiteSettings }) {
  const router = useRouter();
  const [values, setValues] = useState<SiteSettings>(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await adminApi("/api/admin/settings", "PUT", values);
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: "Saved. The site shows the new content right away." } : { ok: false, text: r.error });
    if (r.ok) router.refresh();
  }

  return (
    <form onSubmit={save} className="card max-w-3xl space-y-5 p-6">
      {SETTING_KEYS.map((k) => (
        <label key={k} className="block text-sm">
          <span className="label mb-1 block">{SETTING_LABELS[k]}</span>
          {SHORT.has(k) ? (
            <input className="field" value={values[k]} onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))} inputMode={k === "whatsapp_number" ? "numeric" : undefined} />
          ) : (
            <textarea className="field min-h-[96px]" value={values[k]} onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))} maxLength={5000} />
          )}
          {k === "whatsapp_number" && <span className="mt-1 block text-xs text-ink-muted">Digits only, with country code, e.g. 6591973025.</span>}
        </label>
      ))}
      <p className="text-xs text-ink-muted">Empty sections are hidden on the site.</p>
      {msg && <p role="status" className={`rounded-xl px-4 py-3 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-900" : "bg-rose-light"}`}>{msg.text}</p>}
      <button className="btn" disabled={busy} type="submit">Save</button>
    </form>
  );
}
