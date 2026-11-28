"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { photoSrcSet, ratioOf } from "@/lib/photos";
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
 * wall never looks like a rigid grid. Photos are view-only (no lightbox).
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
  const [width, setWidth] = useState(0);
  const box = useRef<HTMLDivElement>(null);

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
            {r.photos.map((p) => {
              const w = Math.ceil(ratioOf(p) * r.height);
              return (
                <div key={p.id} className="relative flex-none overflow-hidden bg-sand" style={{ width: w }}>
                  {/* Plain img: files are pre-sized on upload, and srcset picks the sharp-enough one per screen. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.thumbUrl}
                    srcSet={photoSrcSet(p)}
                    sizes={`${w}px`}
                    alt={p.title || "DUDU7 photograph"}
                    loading={ri < 2 ? "eager" : "lazy"}
                    decoding="async"
                    draggable={false}
                    className="absolute inset-0 h-full w-full select-none object-cover"
                  />
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </>
  );
}
