/**
 * Justified gallery rows: every row fills the full width (no holes), photos
 * keep their own ratio, and no row holds more than `maxPerRow` photos.
 *
 * Rows are chosen together (dynamic programming) rather than one by one, so
 * the last rows never end up as a lone, oversized photo when a better split
 * exists. Each row aims for a target height that varies a little per row, so
 * the wall does not look like a rigid grid.
 */
export interface LayoutOptions {
  /** Width of the gallery in CSS pixels. */
  width: number;
  /** Space between photos in CSS pixels. */
  gap: number;
  /** Most photos allowed in one row. */
  maxPerRow: number;
  /** Ideal row height in CSS pixels. */
  targetHeight: number;
  /** Rows taller than this are capped (and centred) instead of filling the width. */
  maxHeight: number;
}

export interface LayoutRow<T> {
  items: T[];
  height: number;
}

/** Desktop: up to 4 photos a row. Phone: up to 2. */
export function galleryOptions(width: number): LayoutOptions {
  if (width < 600) {
    return { width, gap: 6, maxPerRow: 2, targetHeight: width * 0.72, maxHeight: width * 1.6 };
  }
  return { width, gap: 8, maxPerRow: 4, targetHeight: 380, maxHeight: 640 };
}

/** Same small variation on every visit (seeded), within ±12% of the target. */
function rowTarget(start: number, base: number): number {
  const x = Math.sin((start + 1) * 12.9898) * 43758.5453;
  return base * (0.88 + 0.24 * (x - Math.floor(x)));
}

export function justifyRows<T>(items: T[], ratioOf: (item: T) => number, o: LayoutOptions): LayoutRow<T>[] {
  const n = items.length;
  if (!n || o.width <= 0) return [];
  const ratios = items.map((it) => Math.max(0.2, ratioOf(it) || 1));
  const fill = (from: number, to: number) => {
    let sum = 0;
    for (let i = from; i < to; i++) sum += ratios[i];
    return (o.width - o.gap * (to - from - 1)) / sum;
  };
  const cost = (from: number, to: number) => {
    const h = fill(from, to);
    const d = (h - rowTarget(from, o.targetHeight)) / o.targetHeight;
    // Rows that would have to be capped (not filling the width) are a last resort.
    return d * d + (h > o.maxHeight ? 100 : 0);
  };

  // best[i] = cheapest way to lay out the first i photos; from[i] = where its last row starts.
  const best = new Array<number>(n + 1).fill(Infinity);
  const from = new Array<number>(n + 1).fill(0);
  best[0] = 0;
  for (let i = 1; i <= n; i++) {
    for (let k = 1; k <= Math.min(o.maxPerRow, i); k++) {
      const c = best[i - k] + cost(i - k, i);
      if (c < best[i]) {
        best[i] = c;
        from[i] = i - k;
      }
    }
  }

  const rows: LayoutRow<T>[] = [];
  for (let i = n; i > 0; i = from[i]) {
    rows.unshift({ items: items.slice(from[i], i), height: Math.min(fill(from[i], i), o.maxHeight) });
  }
  return rows;
}
