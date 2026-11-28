"use client";

/* eslint-disable @next/next/no-img-element */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminApi } from "./api";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { ORIGINALS_BUCKET, publicImageUrl } from "@/lib/env";

interface Photo {
  id: string;
  title: string;
  category: string;
  thumbnail_path: string;
  is_published: boolean;
  display_order: number;
  width: number | null;
  height: number | null;
}
interface Category {
  slug: string;
  label: string;
  display_order: number;
}
interface UploadState {
  name: string;
  state: "uploading" | "processing" | "done" | "error";
  error?: string;
}

const MAX = 50 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

export function PhotoManager({ photos, categories }: { photos: Photo[]; categories: Category[] }) {
  const router = useRouter();
  const [category, setCategory] = useState(categories[0]?.slug ?? "");
  const [publish, setPublish] = useState(true);
  const [uploads, setUploads] = useState<UploadState[]>([]);
  const [filter, setFilter] = useState("all");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [newCat, setNewCat] = useState("");
  const [regen, setRegen] = useState<{ done: number; total: number; failed: number } | null>(null);

  async function regenerateAll() {
    if (!window.confirm(`Rebuild the website versions of all ${photos.length} photos from their originals? This takes a few seconds per photo; keep this page open.`)) return;
    let done = 0;
    let failed = 0;
    setRegen({ done, total: photos.length, failed });
    for (const p of photos) {
      const r = await adminApi("/api/admin/photos", "POST", { action: "reprocess", id: p.id });
      done += 1;
      if (!r.ok) failed += 1;
      setRegen({ done, total: photos.length, failed });
    }
    setMsg(failed ? { ok: false, text: `${failed} photo(s) could not be rebuilt. Upload those again.` } : { ok: true, text: "All photos rebuilt." });
    router.refresh();
  }

  const shown = filter === "all" ? photos : photos.filter((p) => p.category === filter);
  const setU = (i: number, u: Partial<UploadState>) => setUploads((list) => list.map((x, j) => (j === i ? { ...x, ...u } : x)));

  async function upload(files: FileList | null) {
    if (!files?.length || !category) return;
    const list = Array.from(files);
    const start = uploads.length;
    setUploads((u) => [...u, ...list.map((f) => ({ name: f.name, state: "uploading" as const }))]);
    const supabase = createSupabaseBrowserClient();

    for (const [k, file] of list.entries()) {
      const i = start + k;
      if (!TYPES.includes(file.type)) {
        setU(i, { state: "error", error: "Only JPEG, PNG or WebP. Export HEIC photos as JPEG first." });
        continue;
      }
      if (file.size > MAX) {
        setU(i, { state: "error", error: "Larger than 50 MB." });
        continue;
      }
      const sign = await adminApi<{ path: string; token: string }>("/api/admin/photos", "POST", { action: "sign", contentType: file.type, size: file.size });
      if (!sign.ok) {
        setU(i, { state: "error", error: sign.error });
        continue;
      }
      const up = await supabase.storage.from(ORIGINALS_BUCKET).uploadToSignedUrl(sign.data.path, sign.data.token, file, { contentType: file.type });
      if (up.error) {
        setU(i, { state: "error", error: up.error.message });
        continue;
      }
      setU(i, { state: "processing" });
      const title = file.name.replace(/\.[^.]+$/, "").slice(0, 120);
      const done = await adminApi("/api/admin/photos", "POST", { action: "process", originalPath: sign.data.path, title, category, isPublished: publish });
      setU(i, done.ok ? { state: "done" } : { state: "error", error: done.error });
    }
    router.refresh();
  }

  async function patch(id: string, body: Record<string, unknown>) {
    const r = await adminApi(`/api/admin/photos/${id}`, "PATCH", body);
    setMsg(r.ok ? null : { ok: false, text: r.error });
    if (r.ok) router.refresh();
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this photo and its files? This cannot be undone.")) return;
    const r = await adminApi<{ warnings?: string }>(`/api/admin/photos/${id}`, "DELETE");
    if (!r.ok) setMsg({ ok: false, text: r.error });
    else setMsg(r.data.warnings ? { ok: false, text: r.data.warnings } : { ok: true, text: "Deleted." });
    router.refresh();
  }

  async function move(id: string, dir: -1 | 1) {
    const ids = photos.map((p) => p.id);
    const i = ids.indexOf(id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    const r = await adminApi("/api/admin/photos", "POST", { action: "reorder", ids });
    if (!r.ok) setMsg({ ok: false, text: r.error });
    router.refresh();
  }

  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    const slug = newCat.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
    if (!slug) return;
    const r = await adminApi("/api/admin/categories", "POST", { slug, label: newCat.trim(), displayOrder: categories.length + 1 });
    setMsg(r.ok ? { ok: true, text: "Category added." } : { ok: false, text: r.error });
    if (r.ok) {
      setNewCat("");
      router.refresh();
    }
  }

  async function deleteCategory(slug: string) {
    if (!window.confirm("Delete this category?")) return;
    const r = await adminApi(`/api/admin/categories?slug=${encodeURIComponent(slug)}`, "DELETE");
    setMsg(r.ok ? { ok: true, text: "Category deleted." } : { ok: false, text: r.error });
    if (r.ok) router.refresh();
  }

  return (
    <div className="space-y-8">
      <section className="card grid gap-5 p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <div>
            <div className="label mb-2">Upload to</div>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <button key={c.slug} type="button" className="opt" aria-pressed={category === c.slug} onClick={() => setCategory(c.slug)}>
                  {c.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" className="opt" aria-pressed={publish} onClick={() => setPublish(true)}>Publish now</button>
            <button type="button" className="opt" aria-pressed={!publish} onClick={() => setPublish(false)}>Keep hidden</button>
          </div>
          <label className="btn cursor-pointer">
            Choose photos
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => { upload(e.target.files); e.target.value = ""; }} />
          </label>
          <p className="text-xs text-ink-muted">JPEG, PNG or WebP, up to 50 MB each. Originals stay private; the site shows a resized WebP copy.</p>
        </div>
        <div>
          {uploads.length > 0 && (
            <ul className="max-h-60 space-y-1 overflow-y-auto text-sm">
              {uploads.map((u, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span className="truncate">{u.name}</span>
                  <span className={u.state === "error" ? "text-rose" : "text-ink-muted"}>{u.state === "error" ? u.error : u.state}</span>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={addCategory} className="mt-4 flex gap-2">
            <input className="field" placeholder="New category" value={newCat} onChange={(e) => setNewCat(e.target.value)} maxLength={60} aria-label="New category" />
            <button className="btn-line px-5" type="submit">Add</button>
          </form>
        </div>
      </section>

      {photos.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white/60 px-4 py-3 text-sm">
          <span className="text-ink-muted">
            {regen && regen.done < regen.total
              ? `Rebuilding ${regen.done} / ${regen.total}…`
              : "Photos look soft? Rebuild the website versions with the current quality settings."}
          </span>
          <button type="button" className="btn-line px-5" disabled={!!regen && regen.done < regen.total} onClick={regenerateAll}>
            Rebuild all photos
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button className="opt" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>All ({photos.length})</button>
        {categories.map((c) => (
          <span key={c.slug} className="inline-flex items-center">
            <button className="opt" aria-pressed={filter === c.slug} onClick={() => setFilter(c.slug)}>
              {c.label} ({photos.filter((p) => p.category === c.slug).length})
            </button>
            {!photos.some((p) => p.category === c.slug) && (
              <button className="ml-1 h-8 w-8 text-ink-muted hover:text-ink" onClick={() => deleteCategory(c.slug)} aria-label={`Delete ${c.label}`}>×</button>
            )}
          </span>
        ))}
      </div>

      {msg && <p role="status" className={`rounded-xl px-4 py-3 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-900" : "bg-rose-light"}`}>{msg.text}</p>}

      {shown.length === 0 ? (
        <p className="text-sm text-ink-muted">No photos yet.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {shown.map((p) => (
            <li key={p.id} className={`card overflow-hidden ${p.is_published ? "" : "opacity-70"}`}>
              <div className="relative aspect-[4/5] bg-rose-light">
                <img src={publicImageUrl(p.thumbnail_path)} alt={p.title} loading="lazy" className="h-full w-full object-cover" />
                {!p.is_published && <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-xs">Hidden</span>}
              </div>
              <div className="space-y-2 p-3 text-sm">
                <input className="field py-2 text-sm" defaultValue={p.title} aria-label="Title" onBlur={(e) => e.target.value !== p.title && patch(p.id, { title: e.target.value })} />
                <select className="field py-2 text-sm" value={p.category} aria-label="Category" onChange={(e) => patch(p.id, { category: e.target.value })}>
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>{c.label}</option>
                  ))}
                </select>
                <div className="flex items-center gap-1">
                  <button className="opt min-h-[36px] flex-1 px-2 text-xs" aria-pressed={p.is_published} onClick={() => patch(p.id, { isPublished: !p.is_published })}>
                    {p.is_published ? "Published" : "Publish"}
                  </button>
                  {filter === "all" && (
                    <>
                      <button className="opt min-h-[36px] w-9 px-0" onClick={() => move(p.id, -1)} aria-label="Move earlier">↑</button>
                      <button className="opt min-h-[36px] w-9 px-0" onClick={() => move(p.id, 1)} aria-label="Move later">↓</button>
                    </>
                  )}
                  <button className="opt min-h-[36px] w-9 px-0" onClick={() => remove(p.id)} aria-label="Delete">×</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
