import { describe, expect, it } from "vitest";
import { galleryOptions, justifyRows } from "@/lib/gallery-layout";

const P = 2 / 3; // portrait
const L = 3 / 2; // landscape
const lay = (ratios: number[], width: number) => {
  const o = galleryOptions(width);
  return { o, rows: justifyRows(ratios, (r) => r, o) };
};
const rowWidth = (row: { items: number[]; height: number }, gap: number) =>
  row.items.reduce((a, r) => a + r * row.height, 0) + gap * (row.items.length - 1);

describe("justifyRows", () => {
  it("puts at most 4 photos in a desktop row and fills the width", () => {
    const ratios = [P, P, L, P, P, P, L, L, P, P, P, P, P, L, P, P, P, P, P, P];
    const { o, rows } = lay(ratios, 1110);
    expect(rows.flatMap((r) => r.items)).toEqual(ratios);
    for (const r of rows) {
      expect(r.items.length).toBeLessThanOrEqual(4);
      expect(rowWidth(r, o.gap)).toBeCloseTo(1110, 0);
    }
  });

  it("makes portrait rows about 1.7x the old 7-per-row size on desktop", () => {
    const { rows } = lay(Array(12).fill(P), 1110);
    expect(rows.map((r) => r.items.length)).toEqual([4, 4, 4]);
    expect(rows[0].height).toBeGreaterThan(380);
  });

  it("puts at most 2 photos in a phone row", () => {
    const ratios = [P, P, P, L, P, L, L, P, P];
    const { o, rows } = lay(ratios, 334);
    for (const r of rows) {
      expect(r.items.length).toBeLessThanOrEqual(2);
      expect(rowWidth(r, o.gap)).toBeCloseTo(334, 0);
    }
  });

  it("never leaves a single oversized photo at the end on desktop", () => {
    const { rows } = lay(Array(13).fill(P), 1110);
    expect(rows.every((r) => r.height <= 640)).toBe(true);
    expect(rows.every((r) => r.items.length >= 3)).toBe(true);
  });

  it("caps the height when there are too few photos to fill a row", () => {
    const { rows } = lay([P], 1110);
    expect(rows).toEqual([{ items: [P], height: 640 }]);
  });
});
