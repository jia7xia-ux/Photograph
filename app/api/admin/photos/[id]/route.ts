import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";
import { handleDbError, handleZodError, jsonError, readJson } from "@/lib/errors";
import { photoUpdateSchema } from "@/lib/validation/admin";
import { ORIGINALS_BUCKET, PUBLIC_BUCKET } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const parsed = photoUpdateSchema.safeParse(await readJson(req));
  if (!parsed.success) return handleZodError(parsed.error);
  const p = parsed.data;
  const patch: Record<string, unknown> = {};
  if (p.title !== undefined) patch.title = p.title;
  if (p.category !== undefined) patch.category = p.category;
  if (p.isPublished !== undefined) patch.is_published = p.isPublished;
  if (p.displayOrder !== undefined) patch.display_order = p.displayOrder;
  const { data, error } = await auth.db.from("photos").update(patch).eq("id", params.id).select().maybeSingle();
  if (error?.code === "23503") return jsonError(400, "Unknown category.");
  if (error) return handleDbError(error);
  if (!data) return jsonError(404, "Photo not found.");
  return NextResponse.json(data);
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const db = auth.db;
  const { data: photo, error } = await db.from("photos").select("*").eq("id", params.id).maybeSingle();
  if (error) return handleDbError(error);
  if (!photo) return jsonError(404, "Photo not found.");

  // Remove the row first so the photo disappears from the site even if a file
  // removal fails; leftover files are private or unlinked and can be retried.
  const del = await db.from("photos").delete().eq("id", photo.id);
  if (del.error) return handleDbError(del.error);

  const pub = await db.storage.from(PUBLIC_BUCKET).remove([photo.display_path, photo.thumbnail_path]);
  const orig = await db.storage.from(ORIGINALS_BUCKET).remove([photo.original_path]);
  const warnings = [pub.error && "public files", orig.error && "original file"].filter(Boolean);
  return NextResponse.json({ ok: true, warnings: warnings.length ? `Could not remove ${warnings.join(" and ")} from storage.` : undefined });
}
