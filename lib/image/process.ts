import "server-only";
import sharp from "sharp";

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
export const ALLOWED_TYPES: Record<string, "jpg" | "png" | "webp"> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export interface ProcessedImage {
  display: Buffer;
  thumb: Buffer;
  width: number;
  height: number;
}

/**
 * Makes the two public versions of an uploaded photo, sized for 2x and 3x
 * (Retina) screens:
 * display: longest side 2560px, WebP q86 (lightbox, home banner)
 * thumb:   longest side 1200px, WebP q82, lightly sharpened (gallery grid)
 * Colour is kept: the photo's own colour profile (e.g. iPhone Display P3)
 * is carried over and smart chroma subsampling keeps fine colour detail.
 * EXIF rotation is applied; other metadata (incl. GPS) is stripped.
 */
export async function processImage(input: Buffer): Promise<ProcessedImage> {
  const base = sharp(input, { failOn: "error", limitInputPixels: 120_000_000 }).rotate().keepIccProfile();
  const meta = await base.metadata();
  if (!meta.format || !["jpeg", "png", "webp"].includes(meta.format)) {
    throw new Error("unsupported_image");
  }
  const display = await base
    .clone()
    .resize({ width: 2560, height: 2560, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 86, smartSubsample: true, effort: 5 })
    .toBuffer({ resolveWithObject: true });
  const thumb = await base
    .clone()
    .resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true })
    .sharpen({ sigma: 0.5 })
    .webp({ quality: 82, smartSubsample: true, effort: 5 })
    .toBuffer();
  return { display: display.data, thumb, width: display.info.width, height: display.info.height };
}

export const MAX_PROP_IMAGE_BYTES = 4 * 1024 * 1024;

/** Prop card photo: 800px wide WebP, metadata stripped. */
export async function processPropImage(input: Buffer): Promise<Buffer> {
  const img = sharp(input, { failOn: "error", limitInputPixels: 60_000_000 }).rotate();
  const meta = await img.metadata();
  if (!meta.format || !["jpeg", "png", "webp"].includes(meta.format)) throw new Error("unsupported_image");
  return img.resize({ width: 800, height: 800, fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
}
