import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/admin";
import { handleDbError, handleZodError, jsonError, readJson } from "@/lib/errors";
import { photoCreateSchema } from "@/lib/validation/admin";
import { ALLOWED_TYPES, MAX_UPLOAD_BYTES, processImage } from "@/lib/image/process";
import { ORIGINALS_BUCKET, PUBLIC_BUCKET } from "@/lib/env";
import { orderChanges } from "@/lib/reorder";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
// Resizing a large photo can take a few seconds.
export const maxDuration = 60;

const signSchema = z.object({
  action: z.literal("sign"),
  contentType: z.string(),
  size: z.number().int().positive(),
});
const reorderSchema = z.object({ action: z.literal("reorder"), ids: z.array(z.string().uuid()).min(1).max(1000) });
const reprocessSchema = z.object({ action: z.literal("reprocess"), id: z.string().uuid() });

/** New file names on every (re)process, so browsers and the CDN never show a cached old version. */
const publicPaths = (id: string) => {
  const v = Date.now().toString(36);
  return { displayPath: `display/${id}-${v}.webp`, thumbPath: `thumb/${id}-${v}.webp` };
};
const UPLOAD_OPTS = { contentType: "image/webp", cacheControl: "31536000", upsert: false };

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const { data, error } = await auth.db.from("photos").select("*").order("display_order").order("created_at", { ascending: false });
  if (error) return handleDbError(error);
  return NextResponse.json({ photos: data });
}

/**
 * Upload is two steps because Vercel limits request bodies to about 4.5 MB:
 *  1. action "sign": returns a signed URL; the browser uploads the original
 *     straight to the private bucket.
 *  2. action "process": the server reads the original, makes the WebP display
 *     and thumbnail files, uploads them to the public bucket and saves the row.
 * Also: action "reorder" with ids in the new order, and action "reprocess"
 * to rebuild one photo's public versions from its stored original.
 */
export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const body = (await readJson(req)) as { action?: string } | null;
  const db = auth.db;

  if (body?.action === "sign") {
    const parsed = signSchema.safeParse(body);
    if (!parsed.success) return handleZodError(parsed.error);
    const ext = ALLOWED_TYPES[parsed.data.contentType];
    if (!ext) return jsonError(400, "Only JPEG, PNG or WebP photos can be uploaded.", "unsupported_type");
    if (parsed.data.size > MAX_UPLOAD_BYTES) return jsonError(400, "Each photo must be 50 MB or smaller.", "too_large");
    const path = `${new Date().getUTCFullYear()}/${randomUUID()}.${ext}`;
    const { data, error } = await db.storage.from(ORIGINALS_BUCKET).createSignedUploadUrl(path);
    if (error) return handleDbError(error);
    return NextResponse.json({ path, token: data.token });
  }

  if (body?.action === "reorder") {
    const parsed = reorderSchema.safeParse(body);
    if (!parsed.success) return handleZodError(parsed.error);
    const ids = parsed.data.ids;
    if (new Set(ids).size !== ids.length) return jsonError(400, "A photo appears twice in the new order.");
    const { data: rows, error } = await db.from("photos").select("id, display_order");
    if (error) return handleDbError(error);
    // Only rows that moved are written, several at a time (one request per row
    // in a loop made every move take seconds).
    const changes = orderChanges(ids, new Map(rows.map((r) => [r.id as string, r.display_order as number])));
    for (let k = 0; k < changes.length; k += 10) {
      const results = await Promise.all(
        changes.slice(k, k + 10).map((c) => db.from("photos").update({ display_order: c.order }).eq("id", c.id)),
      );
      const failed = results.find((r) => r.error);
      if (failed?.error) return handleDbError(failed.error);
    }
    return NextResponse.json({ ok: true, updated: changes.length });
  }

  if (body?.action === "process") {
    const parsed = photoCreateSchema.safeParse(body);
    if (!parsed.success) return handleZodError(parsed.error);
    const p = parsed.data;

    const dl = await db.storage.from(ORIGINALS_BUCKET).download(p.originalPath);
    if (dl.error || !dl.data) return jsonError(400, "Upload not found. Please upload the photo again.", "missing_original");
    if (dl.data.size > MAX_UPLOAD_BYTES) {
      await db.storage.from(ORIGINALS_BUCKET).remove([p.originalPath]);
      return jsonError(400, "Each photo must be 50 MB or smaller.", "too_large");
    }

    let img;
    try {
      img = await processImage(Buffer.from(await dl.data.arrayBuffer()));
    } catch {
      await db.storage.from(ORIGINALS_BUCKET).remove([p.originalPath]);
      return jsonError(400, "This file could not be read as a photo. Please export it as JPEG and try again.", "processing_failed");
    }

    const id = randomUUID();
    const { displayPath, thumbPath } = publicPaths(id);
    const up1 = await db.storage.from(PUBLIC_BUCKET).upload(displayPath, img.display, UPLOAD_OPTS);
    const up2 = up1.error ? up1 : await db.storage.from(PUBLIC_BUCKET).upload(thumbPath, img.thumb, UPLOAD_OPTS);
    if (up1.error || up2.error) {
      await db.storage.from(PUBLIC_BUCKET).remove([displayPath, thumbPath]);
      return handleDbError(up1.error ?? up2.error);
    }

    const { data: last } = await db.from("photos").select("display_order").order("display_order", { ascending: false }).limit(1).maybeSingle();
    const { data, error } = await db
      .from("photos")
      .insert({
        id,
        title: p.title,
        category: p.category,
        original_path: p.originalPath,
        display_path: displayPath,
        thumbnail_path: thumbPath,
        width: img.width,
        height: img.height,
        is_published: p.isPublished,
        display_order: (last?.display_order ?? -10) + 10,
      })
      .select()
      .single();
    if (error) {
      await db.storage.from(PUBLIC_BUCKET).remove([displayPath, thumbPath]);
      if (error.code === "23503") return jsonError(400, "Unknown category.");
      return handleDbError(error);
    }
    return NextResponse.json(data, { status: 201 });
  }

  // Rebuild the public versions of one photo from its stored original
  // (used after the image settings change; no need to upload again).
  if (body?.action === "reprocess") {
    const parsed = reprocessSchema.safeParse(body);
    if (!parsed.success) return handleZodError(parsed.error);
    const { data: photo, error } = await db.from("photos").select("id, original_path, display_path, thumbnail_path").eq("id", parsed.data.id).maybeSingle();
    if (error) return handleDbError(error);
    if (!photo) return jsonError(404, "Photo not found.");

    const dl = await db.storage.from(ORIGINALS_BUCKET).download(photo.original_path);
    if (dl.error || !dl.data) return jsonError(400, "The original of this photo is missing. Upload it again.", "missing_original");
    let img;
    try {
      img = await processImage(Buffer.from(await dl.data.arrayBuffer()));
    } catch {
      return jsonError(400, "This photo could not be processed.", "processing_failed");
    }

    const { displayPath, thumbPath } = publicPaths(photo.id);
    const up1 = await db.storage.from(PUBLIC_BUCKET).upload(displayPath, img.display, UPLOAD_OPTS);
    const up2 = up1.error ? up1 : await db.storage.from(PUBLIC_BUCKET).upload(thumbPath, img.thumb, UPLOAD_OPTS);
    if (up1.error || up2.error) {
      await db.storage.from(PUBLIC_BUCKET).remove([displayPath, thumbPath]);
      return handleDbError(up1.error ?? up2.error);
    }
    const upd = await db
      .from("photos")
      .update({ display_path: displayPath, thumbnail_path: thumbPath, width: img.width, height: img.height })
      .eq("id", photo.id);
    if (upd.error) {
      await db.storage.from(PUBLIC_BUCKET).remove([displayPath, thumbPath]);
      return handleDbError(upd.error);
    }
    await db.storage.from(PUBLIC_BUCKET).remove([photo.display_path, photo.thumbnail_path]);
    return NextResponse.json({ ok: true });
  }

  return jsonError(400, "Unknown action.");
}
