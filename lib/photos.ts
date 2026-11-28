import type { GalleryPhoto } from "@/types";

export const ratioOf = (p: Pick<GalleryPhoto, "width" | "height">) =>
  p.width && p.height ? p.width / p.height : 0.8;

/** First landscape photo, else the first photo. */
export function pickWide(photos: GalleryPhoto[], skip: string[] = []): GalleryPhoto | null {
  const pool = photos.filter((p) => !skip.includes(p.id));
  return pool.find((p) => ratioOf(p) > 1.2) ?? pool[0] ?? null;
}
