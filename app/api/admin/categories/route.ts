import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";
import { handleDbError, handleZodError, jsonError, readJson } from "@/lib/errors";
import { categorySchema } from "@/lib/validation/admin";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const parsed = categorySchema.safeParse(await readJson(req));
  if (!parsed.success) return handleZodError(parsed.error);
  const c = parsed.data;
  const { error } = await auth.db
    .from("photo_categories")
    .upsert({ slug: c.slug, label: c.label, display_order: c.displayOrder }, { onConflict: "slug" });
  if (error) return handleDbError(error);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const slug = req.nextUrl.searchParams.get("slug") ?? "";
  const { error } = await auth.db.from("photo_categories").delete().eq("slug", slug);
  if (error?.code === "23503") return jsonError(409, "Move or delete the photos in this category first.");
  if (error) return handleDbError(error);
  return NextResponse.json({ ok: true });
}
