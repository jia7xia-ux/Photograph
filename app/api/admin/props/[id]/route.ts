import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";
import { handleDbError, handleZodError, jsonError, readJson } from "@/lib/errors";
import { propUpdateSchema } from "@/lib/validation/admin";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const parsed = propUpdateSchema.safeParse(await readJson(req));
  if (!parsed.success) return handleZodError(parsed.error);
  const p = parsed.data;
  const patch: Record<string, unknown> = {};
  if (p.name !== undefined) patch.name = p.name;
  if (p.nameZh !== undefined) patch.name_zh = p.nameZh || null;
  if (p.price !== undefined) patch.price = p.price;
  if (p.isActive !== undefined) patch.is_active = p.isActive;
  if (p.displayOrder !== undefined) patch.display_order = p.displayOrder;
  const { data, error } = await auth.db.from("props").update(patch).eq("id", params.id).select().maybeSingle();
  if (error) return handleDbError(error);
  if (!data) return jsonError(404, "Prop not found.");
  return NextResponse.json(data);
}

// Old bookings keep their own copy of prop names and prices (props_snapshot),
// so deleting a prop never changes a past booking. Deactivating is usually enough.
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const { data, error } = await auth.db.from("props").delete().eq("id", params.id).select("id");
  if (error) return handleDbError(error);
  if (!data?.length) return jsonError(404, "Prop not found.");
  return NextResponse.json({ ok: true });
}
