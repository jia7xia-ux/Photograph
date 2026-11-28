"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ratioOf } from "@/lib/photos";
import type { GalleryPhoto, PhotoCategory } from "@/types";

const GAP = 8;

/** Seeded random, so row heights are the same on every visit. */
function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

interface Row {
  photos: GalleryPhoto[];
  height: number;
}

/**
 * Justified rows: each row fills the full width with no holes. Widths follow
 * each photo's own ratio (portrait or landscape) and row heights vary, so the
 * wall never looks like a rigid grid.
 */
function layout(photos: GalleryPhoto[], width: number): Row[] {
  if (!width) return [];
  const phone = width < 600;
  const rnd = seeded(11);
  const target = () => (phone ? 150 + rnd() * 70 : 260 + rnd() * 160);
  const fit = (ps: GalleryPhoto[], sum: number) => (width - GAP * (ps.length - 1)) / sum;
  const rows: { ps: GalleryPhoto[]; sum: number; t: number }[] = [];
  let ps: GalleryPhoto[] = [];
  let sum = 0;
  let t = target();
  for (const p of photos) {
    ps.push(p);
    sum += ratioOf(p);
    if (sum * t + GAP * (ps.length - 1) >= width) {
      rows.push({ ps, sum, t });
      ps = [];
      sum = 0;
      t = target();
    }
  }
  if (ps.length) {
    // The last row still fills the width; if that would make it too tall, merge it upward.
    if (fit(ps, sum) > t * 1.5 && rows.length) {
      const prev = rows.pop()!;
      rows.push({ ps: [...prev.ps, ...ps], sum: prev.sum + sum, t: prev.t });
    } else rows.push({ ps, sum, t });
  }
  return rows.map((r) => ({ photos: r.ps, height: fit(r.ps, r.sum) }));
}

export function JustifiedGallery({
  photos,
  categories,
  initialCategory = "all",
}: {
  photos: GalleryPhoto[];
  categories: PhotoCategory[];
  initialCategory?: string;
}) {
  const [cat, setCat] = useState(initialCategory);
  const [open, setOpen] = useState<number | null>(null);
  const [width, setWidth] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const shown = useMemo(() => (cat === "all" ? photos : photos.filter((p) => p.category === cat)), [photos, cat]);
  const usedCats = categories.filter((c) => photos.some((p) => p.category === c.slug));
  const rows = useMemo(() => layout(shown, width), [shown, width]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const go = useCallback((d: number) => setOpen((i) => (i === null ? null : (i + d + shown.length) % shown.length)), [shown.length]);

  useEffect(() => {
    if (open === null) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, go]);

  const setCategory = (slug: string) => {
    setCat(slug);
    const url = new URL(window.location.href);
    if (slug === "all") url.searchParams.delete("category");
    else url.searchParams.set("category", slug);
    window.history.replaceState(null, "", url);
  };

  if (photos.length === 0) {
    return <p className="py-24 text-center font-serif text-2xl font-light italic text-ink-muted">New work coming soon.</p>;
  }

  const current = open === null ? null : shown[open];
  const curRatio = current ? ratioOf(current) : 1;

  return (
    <>
      {usedCats.length > 1 && (
        <div className="mb-9 flex flex-wrap justify-center gap-x-6 gap-y-1" role="group" aria-label="Category">
          {[{ slug: "all", label: "All" }, ...usedCats].map((c) => (
            <button
              key={c.slug}
              type="button"
              aria-pressed={cat === c.slug}
              onClick={() => setCategory(c.slug)}
              className={`border-b px-0.5 py-2.5 text-[11px] uppercase tracking-[.28em] ${
                cat === c.slug ? "border-rose text-ink-mid" : "border-transparent text-ink-muted"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}

      <div ref={box} className="mx-auto max-w-[1240px]">
        {rows.map((r, ri) => (
          <div key={ri} className="mb-2 flex gap-2" style={{ height: r.height }}>
            {r.photos.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setOpen(shown.indexOf(p))}
                className="group relative flex-none cursor-zoom-in overflow-hidden bg-sand"
                style={{ width: ratioOf(p) * r.height }}
                aria-label={p.title ? `Open ${p.title}` : "Open photo"}
              >
                <Image
                  src={p.thumbUrl}
                  alt={p.title || "DUDU7 photograph"}
                  fill
                  loading="lazy"
                  sizes={`${Math.ceil(ratioOf(p) * r.height)}px`}
                  className="object-cover transition-transform duration-[1200ms] group-hover:scale-[1.03]"
                />
              </button>
            ))}
          </div>
        ))}
      </div>

      {current && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-cream/[.97]"
          role="dialog"
          aria-modal="true"
          aria-label={current.title || "Photo"}
          onClick={(e) => e.target === e.currentTarget && setOpen(null)}
        >
          <button ref={closeRef} type="button" onClick={() => setOpen(null)} className="absolute right-3 top-3 h-12 w-12 font-serif text-[34px] font-light text-ink-mid" aria-label="Close">
            ×
          </button>
          {shown.length > 1 && (
            <>
              <button type="button" onClick={() => go(-1)} className="absolute left-2 top-1/2 h-12 w-12 -translate-y-1/2 font-serif text-[34px] font-light text-ink-mid" aria-label="Previous">
                ‹
              </button>
              <button type="button" onClick={() => go(1)} className="absolute right-2 top-1/2 h-12 w-12 -translate-y-1/2 font-serif text-[34px] font-light text-ink-mid" aria-label="Next">
                ›
              </button>
            </>
          )}
          <div
            className="relative max-h-[84vh] shadow-[0_40px_80px_-40px_rgba(107,80,64,.35)]"
            style={{ aspectRatio: String(curRatio), width: curRatio > 1 ? "min(900px, 90vw)" : "min(560px, 86vw)" }}
          >
            <Image key={current.id} src={current.displayUrl} alt={current.title || "DUDU7 photograph"} fill sizes="90vw" className="object-contain" />
          </div>
        </div>
      )}
    </>
  );
}
