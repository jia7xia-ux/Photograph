import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";
import { handleDbError, handleZodError, readJson } from "@/lib/errors";
import { settingsUpdateSchema } from "@/lib/validation/admin";
import { settingsFromRows } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const { data, error } = await auth.db.from("site_settings").select("key, value");
  if (error) return handleDbError(error);
  return NextResponse.json({ settings: settingsFromRows(data) });
}

export async function PUT(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const parsed = settingsUpdateSchema.safeParse(await readJson(req));
  if (!parsed.success) return handleZodError(parsed.error);
  const rows = Object.entries(parsed.data).map(([key, value]) => ({ key, value: (value ?? "").trim() }));
  if (rows.length) {
    const { error } = await auth.db.from("site_settings").upsert(rows, { onConflict: "key" });
    if (error) return handleDbError(error);
  }
  return NextResponse.json({ ok: true });
}
