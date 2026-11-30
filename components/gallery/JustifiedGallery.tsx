"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { galleryOptions, justifyRows } from "@/lib/gallery-layout";
import { photoSrcSet, ratioOf } from "@/lib/photos";
import type { GalleryPhoto, PhotoCategory } from "@/types";

/** Justified photo wall (see lib/gallery-layout.ts). Photos are view-only. */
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
  const opts = galleryOptions(width);
  const rows = useMemo(() => justifyRows(shown, ratioOf, galleryOptions(width)), [shown, width]);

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
          <div key={ri} className="flex justify-center" style={{ height: r.height, gap: opts.gap, marginBottom: opts.gap }}>
            {r.items.map((p) => {
              const w = Math.floor(ratioOf(p) * r.height);
              return (
                <div key={p.id} className="relative min-w-0 flex-auto overflow-hidden bg-sand" style={{ flexBasis: w, maxWidth: w + 2 }}>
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
