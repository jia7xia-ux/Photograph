import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/admin";
import { handleDbError, jsonError } from "@/lib/errors";
import { MAX_PROP_IMAGE_BYTES, processPropImage } from "@/lib/image/process";
import { PUBLIC_BUCKET } from "@/lib/env";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

const TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Upload (multipart field "file") or replace the photo on a prop card. */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  if (!z.string().uuid().safeParse(params.id).success) return jsonError(404, "Prop not found.");

  const { data: prop, error } = await auth.db.from("props").select("id, image_path").eq("id", params.id).maybeSingle();
  if (error) return handleDbError(error);
  if (!prop) return jsonError(404, "Prop not found.");

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return jsonError(400, "Please choose a photo.");
  if (!TYPES.includes(file.type)) return jsonError(400, "Only JPEG, PNG or WebP.", "unsupported_type");
  if (file.size > MAX_PROP_IMAGE_BYTES) return jsonError(400, "Prop photos must be 4 MB or smaller.", "too_large");

  let webp: Buffer;
  try {
    webp = await processPropImage(Buffer.from(await file.arrayBuffer()));
  } catch {
    return jsonError(400, "This file could not be read as a photo.", "processing_failed");
  }

  const path = `props/${prop.id}-${Date.now()}.webp`;
  const up = await auth.db.storage.from(PUBLIC_BUCKET).upload(path, webp, { contentType: "image/webp", cacheControl: "31536000" });
  if (up.error) return handleDbError(up.error);

  const upd = await auth.db.from("props").update({ image_path: path }).eq("id", prop.id);
  if (upd.error) {
    await auth.db.storage.from(PUBLIC_BUCKET).remove([path]);
    return handleDbError(upd.error);
  }
  if (prop.image_path) await auth.db.storage.from(PUBLIC_BUCKET).remove([prop.image_path]);
  return NextResponse.json({ image_path: path });
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const { data: prop, error } = await auth.db.from("props").select("id, image_path").eq("id", params.id).maybeSingle();
  if (error) return handleDbError(error);
  if (!prop) return jsonError(404, "Prop not found.");
  const upd = await auth.db.from("props").update({ image_path: null }).eq("id", prop.id);
  if (upd.error) return handleDbError(upd.error);
  if (prop.image_path) await auth.db.storage.from(PUBLIC_BUCKET).remove([prop.image_path]);
  return NextResponse.json({ ok: true });
}
