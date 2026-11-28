"use client";

/* eslint-disable @next/next/no-img-element */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminApi } from "./api";
import { publicImageUrl } from "@/lib/env";

interface Prop {
  id: string;
  slug: string;
  name: string;
  name_zh: string | null;
  price: number | string;
  image_path: string | null;
  is_active: boolean;
  display_order: number;
}

type Done = (r: { ok: boolean; error?: string }) => void;

export function PropsManager({ props }: { props: Prop[] }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const done: Done = (r) => {
    setMsg(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: r.error ?? "Error" });
    if (r.ok) router.refresh();
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="card divide-y divide-line">
        <div className="hidden grid-cols-[88px_minmax(0,1fr)] gap-4 px-4 py-3 sm:grid">
          <span className="label">Photo</span>
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_96px_70px_auto_auto] gap-2">
            <span className="label">English name</span>
            <span className="label">中文名</span>
            <span className="label text-right">Price S$</span>
            <span className="label text-right">Order</span>
            <span className="label w-[64px]">Shown</span>
            <span className="w-[92px]" />
          </div>
        </div>
        {props.map((p) => (
          <PropRow key={p.id} p={p} onDone={done} />
        ))}
      </div>
      <NewProp onDone={done} next={(props.at(-1)?.display_order ?? 0) + 1} />
      {msg && <p role="status" className={`rounded-lg px-4 py-3 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-900" : "bg-rose-light"}`}>{msg.text}</p>}
      <p className="text-xs text-ink-muted">
        English name shows on the calculator cards, Chinese name in the price list. Photos: JPEG/PNG/WebP up to 4 MB, shown at 4:3.
        Turning a prop off hides it from customers; past bookings keep the name and price they were made with.
      </p>
    </div>
  );
}

function PropRow({ p, onDone }: { p: Prop; onDone: Done }) {
  const [name, setName] = useState(p.name);
  const [nameZh, setNameZh] = useState(p.name_zh ?? "");
  const [price, setPrice] = useState(String(p.price));
  const [order, setOrder] = useState(String(p.display_order));
  const [uploading, setUploading] = useState(false);

  const save = async (patch: Record<string, unknown>) => {
    const r = await adminApi(`/api/admin/props/${p.id}`, "PATCH", patch);
    onDone(r.ok ? { ok: true } : { ok: false, error: r.error });
  };

  async function upload(file: File | undefined) {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) return onDone({ ok: false, error: "Prop photos must be 4 MB or smaller." });
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(`/api/admin/props/${p.id}/image`, { method: "POST", body: fd });
    const data = await res.json().catch(() => null);
    setUploading(false);
    onDone(res.ok ? { ok: true } : { ok: false, error: data?.error?.message ?? "Upload failed." });
  }

  async function removeImage() {
    const r = await adminApi(`/api/admin/props/${p.id}/image`, "DELETE");
    onDone(r.ok ? { ok: true } : { ok: false, error: r.error });
  }

  return (
    <div className="grid grid-cols-[88px_minmax(0,1fr)] gap-4 p-4 text-sm">
      <div className="space-y-1.5">
        <div className="grid aspect-[4/3] place-items-center overflow-hidden rounded-md bg-sand text-[10px] text-ink-muted">
          {p.image_path ? <img src={publicImageUrl(p.image_path)} alt="" className="h-full w-full object-cover" /> : "No photo"}
        </div>
        <label className="block cursor-pointer text-center text-xs text-rose underline underline-offset-2">
          {uploading ? "Uploading…" : p.image_path ? "Replace" : "Upload"}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {p.image_path && (
          <button type="button" className="block w-full text-center text-xs text-ink-muted underline" onClick={removeImage}>
            Remove
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_96px_70px_auto_auto]">
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} aria-label="English name" />
        <input className="field" value={nameZh} onChange={(e) => setNameZh(e.target.value)} aria-label="Chinese name" placeholder="中文名" />
        <input className="field text-right" type="number" step="0.01" min="0" value={price} onChange={(e) => setPrice(e.target.value)} aria-label="Price (S$)" />
        <input className="field text-right" type="number" min="0" value={order} onChange={(e) => setOrder(e.target.value)} aria-label="Order" />
        <button type="button" className="opt" aria-pressed={p.is_active} onClick={() => save({ isActive: !p.is_active })}>
          {p.is_active ? "On" : "Off"}
        </button>
        <button type="button" className="btn px-5" onClick={() => save({ name, nameZh, price: Number(price), displayOrder: Number(order) })}>
          Save
        </button>
      </div>
    </div>
  );
}

function NewProp({ onDone, next }: { onDone: Done; next: number }) {
  const [name, setName] = useState("");
  const [nameZh, setNameZh] = useState("");
  const [price, setPrice] = useState("");
  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  return (
    <form
      className="card flex flex-wrap items-end gap-3 p-4 text-sm"
      onSubmit={async (e) => {
        e.preventDefault();
        const r = await adminApi("/api/admin/props", "POST", { name, nameZh, slug, price: Number(price), isActive: true, displayOrder: next });
        onDone(r.ok ? { ok: true } : { ok: false, error: r.error });
        if (r.ok) {
          setName("");
          setNameZh("");
          setPrice("");
        }
      }}
    >
      <label className="min-w-[180px] flex-1">
        <span className="label mb-1 block">New prop (English)</span>
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} />
      </label>
      <label className="min-w-[140px] flex-1">
        <span className="label mb-1 block">中文名</span>
        <input className="field" value={nameZh} onChange={(e) => setNameZh(e.target.value)} maxLength={60} />
      </label>
      <label className="w-28">
        <span className="label mb-1 block">Price S$</span>
        <input className="field text-right" type="number" step="0.01" min="0" value={price} onChange={(e) => setPrice(e.target.value)} required />
      </label>
      <button className="btn px-6" type="submit" disabled={!slug}>
        Add
      </button>
    </form>
  );
}
