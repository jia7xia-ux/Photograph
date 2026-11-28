import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";
import { handleDbError, handleZodError, jsonError, readJson } from "@/lib/errors";
import { propCreateSchema } from "@/lib/validation/admin";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const { data, error } = await auth.db.from("props").select("*").order("display_order");
  if (error) return handleDbError(error);
  return NextResponse.json({ props: data });
}

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const parsed = propCreateSchema.safeParse(await readJson(req));
  if (!parsed.success) return handleZodError(parsed.error);
  const p = parsed.data;
  const { data, error } = await auth.db
    .from("props")
    .insert({ name: p.name, name_zh: p.nameZh || null, slug: p.slug, price: p.price, is_active: p.isActive, display_order: p.displayOrder })
    .select()
    .single();
  if (error?.code === "23505") return jsonError(409, "A prop with this short name already exists.");
  if (error) return handleDbError(error);
  return NextResponse.json(data, { status: 201 });
}
