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
 * Makes the two public versions of an uploaded photo:
 * display: longest side 2048px, WebP q82 (lightbox)
 * thumb:   600px wide, WebP q74 (grids)
 * EXIF rotation is applied and metadata (incl. GPS) is stripped.
 */
export async function processImage(input: Buffer): Promise<ProcessedImage> {
  const base = sharp(input, { failOn: "error", limitInputPixels: 120_000_000 }).rotate();
  const meta = await base.metadata();
  if (!meta.format || !["jpeg", "png", "webp"].includes(meta.format)) {
    throw new Error("unsupported_image");
  }
  const display = await base
    .clone()
    .resize({ width: 2048, height: 2048, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });
  const thumb = await base
    .clone()
    .resize({ width: 600, withoutEnlargement: true })
    .webp({ quality: 74 })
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
