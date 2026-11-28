import type { GalleryPhoto } from "@/types";

export const ratioOf = (p: Pick<GalleryPhoto, "width" | "height">) =>
  p.width && p.height ? p.width / p.height : 0.8;

/** Long side of the grid version made on upload (see lib/image/process.ts). */
export const THUMB_LONG_SIDE = 1200;

/**
 * srcset with both stored versions, so each screen downloads only what it
 * needs: phones get the 1200px grid file, large Retina screens the 2560px one.
 */
export function photoSrcSet(p: Pick<GalleryPhoto, "width" | "height" | "thumbUrl" | "displayUrl">): string | undefined {
  if (!p.width || !p.height) return undefined;
  const thumbW = Math.round(p.width * Math.min(1, THUMB_LONG_SIDE / Math.max(p.width, p.height)));
  return thumbW >= p.width ? `${p.displayUrl} ${p.width}w` : `${p.thumbUrl} ${thumbW}w, ${p.displayUrl} ${p.width}w`;
}

/** First landscape photo, else the first photo. */
export function pickWide(photos: GalleryPhoto[], skip: string[] = []): GalleryPhoto | null {
  const pool = photos.filter((p) => !skip.includes(p.id));
  return pool.find((p) => ratioOf(p) > 1.2) ?? pool[0] ?? null;
}
