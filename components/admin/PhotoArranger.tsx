"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useRef, useState } from "react";
import { adminApi } from "./api";
import { publicImageUrl } from "@/lib/env";
import { galleryOptions, justifyRows } from "@/lib/gallery-layout";
import { moveId, stepId } from "@/lib/reorder";

export interface ArrangePhoto {
  id: string;
  title: string;
  thumbnail_path: string;
  is_published: boolean;
  width: number | null;
  height: number | null;
}

/** The public Gallery is laid out for this width on a computer; the preview is that layout, scaled down. */
const SITE_WIDTH = 1160;
const PREVIEW_MAX = 640;
const ratio = (p: ArrangePhoto) =>
  p.width && p.height ? p.width / p.height : 0.8;

/**
 * Arrange the Gallery order on a scaled preview of the real Gallery.
 * Drag a photo onto another (computer), or tap one and then tap where it
 * should go (phone). Arrow keys move the focused photo. Nothing is saved
 * until "Save order", which sends one request.
 */
export function PhotoArranger({
  photos,
  onClose,
}: {
  photos: ArrangePhoto[];
  onClose: (saved: boolean) => void;
}) {
  const byId = useMemo(() => new Map(photos.map((p) => [p.id, p])), [photos]);
  const hidden = photos.filter((p) => !p.is_published);
  const [order, setOrder] = useState(() =>
    photos.filter((p) => p.is_published).map((p) => p.id),
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [drop, setDrop] = useState<{ id: string; after: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [width, setWidth] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const focusAfterMove = useRef<string | null>(null);

  const initial = useMemo(
    () =>
      photos
        .filter((p) => p.is_published)
        .map((p) => p.id)
        .join(),
    [photos],
  );
  const dirty = order.join() !== initial;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!focusAfterMove.current) return;
    document
      .querySelector<HTMLElement>(`[data-arrange="${focusAfterMove.current}"]`)
      ?.focus();
    focusAfterMove.current = null;
  });

  const previewWidth = Math.min(width, PREVIEW_MAX);
  const scale = previewWidth / SITE_WIDTH;
  const opts = galleryOptions(SITE_WIDTH);
  const rows = useMemo(
    () =>
      justifyRows(
        order.map((id) => byId.get(id)).filter((p): p is ArrangePhoto => !!p),
        ratio,
        galleryOptions(SITE_WIDTH),
      ),
    [order, byId],
  );
  const position = new Map(order.map((id, i) => [id, i + 1]));
  const gap = Math.max(2, opts.gap * scale);

  function tap(id: string) {
    if (!selected) return setSelected(id);
    if (selected === id) return setSelected(null);
    const forward = order.indexOf(selected) < order.indexOf(id);
    setOrder((o) => moveId(o, selected, id, forward));
    setSelected(null);
  }

  function onKey(e: React.KeyboardEvent, id: string) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      tap(id);
    } else if (
      e.key === "ArrowLeft" ||
      e.key === "ArrowUp" ||
      e.key === "ArrowRight" ||
      e.key === "ArrowDown"
    ) {
      e.preventDefault();
      focusAfterMove.current = id;
      setOrder((o) =>
        stepId(o, id, e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1),
      );
    } else if (e.key === "Escape") {
      setSelected(null);
    }
  }

  async function save() {
    setSaving(true);
    setError(null);
    const r = await adminApi("/api/admin/photos", "POST", {
      action: "reorder",
      ids: [...order, ...hidden.map((p) => p.id)],
    });
    setSaving(false);
    if (!r.ok) return setError(r.error);
    onClose(true);
  }

  const actions = (
    <div className="flex gap-2">
      <button type="button" className="btn-line px-5" onClick={() => onClose(false)} disabled={saving}>
        Cancel
      </button>
      <button type="button" className="btn px-6" onClick={save} disabled={!dirty || saving}>
        {saving ? "Saving…" : "Save order"}
      </button>
    </div>
  );

  return (
    <section
      className="card space-y-5 p-5 sm:p-6"
      aria-label="Arrange photo order"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg text-ink">Arrange the Gallery</h2>
          <p className="mt-1 text-sm text-ink-muted">
            {selected
              ? "Now tap the spot where this photo should go. Tap it again to cancel."
              : "Drag a photo onto another to move it, or tap a photo and then tap where it should go."}
          </p>
        </div>
        {actions}
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-rose-light px-4 py-3 text-sm">
          {error}
        </p>
      )}

      <div ref={box}>
        <div
          className="mx-auto"
          style={{ width: previewWidth }}
          role="list"
          aria-label="Published photos in Gallery order"
        >
          {rows.map((r, ri) => (
            <div
              key={ri}
              className="flex justify-center"
              style={{ height: r.height * scale, gap, marginBottom: gap }}
            >
              {r.items.map((p) => {
                const w = Math.floor(ratio(p) * r.height * scale);
                const isDrop = drop?.id === p.id && dragId !== p.id;
                return (
                  <div
                    key={p.id}
                    role="listitem"
                    tabIndex={0}
                    data-arrange={p.id}
                    draggable
                    aria-label={`${p.title || "Photo"}, position ${position.get(p.id)}${selected === p.id ? ", selected" : ""}`}
                    className={`relative min-w-0 flex-auto cursor-grab touch-manipulation select-none overflow-hidden bg-rose-light outline-none focus-visible:ring-4 focus-visible:ring-ink/40 ${
                      selected === p.id ? "ring-4 ring-inset ring-rose" : ""
                    } ${dragId === p.id ? "opacity-40" : ""}`}
                    style={{ flexBasis: w, maxWidth: w + 2 }}
                    onClick={() => tap(p.id)}
                    onKeyDown={(e) => onKey(e, p.id)}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", p.id);
                      setDragId(p.id);
                      setSelected(null);
                    }}
                    onDragOver={(e) => {
                      if (!dragId) return;
                      e.preventDefault();
                      const rect = e.currentTarget.getBoundingClientRect();
                      const after = e.clientX > rect.left + rect.width / 2;
                      if (drop?.id !== p.id || drop.after !== after)
                        setDrop({ id: p.id, after });
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragId && drop)
                        setOrder((o) => moveId(o, dragId, drop.id, drop.after));
                      setDragId(null);
                      setDrop(null);
                    }}
                    onDragEnd={() => {
                      setDragId(null);
                      setDrop(null);
                    }}
                  >
                    <img
                      src={publicImageUrl(p.thumbnail_path)}
                      alt=""
                      draggable={false}
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                    />
                    <span className="pointer-events-none absolute left-1 top-1 rounded bg-white/85 px-1.5 text-[11px] tabular-nums text-ink">
                      {position.get(p.id)}
                    </span>
                    {isDrop && (
                      <span
                        className={`pointer-events-none absolute inset-y-0 w-1 bg-rose ${drop.after ? "right-0" : "left-0"}`}
                        aria-hidden
                      />
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <p className="mt-2 text-center text-xs text-ink-muted">
          Preview of the Gallery on a computer. On phones the same order shows 2
          per row.
        </p>
      </div>

      <div className="flex justify-end">{actions}</div>

      {hidden.length > 0 && (
        <div>
          <div className="label mb-2">
            Hidden: not on the site, kept after the published photos
          </div>
          <div className="flex flex-wrap gap-2">
            {hidden.map((p) => (
              <img
                key={p.id}
                src={publicImageUrl(p.thumbnail_path)}
                alt={p.title}
                className="h-16 w-auto rounded opacity-60"
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
