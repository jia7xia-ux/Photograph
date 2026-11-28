import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";
import { handleDbError, handleZodError, readJson } from "@/lib/errors";
import { pricingUpdateSchema } from "@/lib/validation/admin";
import { PRICING_KEYS } from "@/lib/pricing/config";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const { data, error } = await auth.db.from("pricing_config").select("config_key, config_value, updated_at, updated_by");
  if (error) return handleDbError(error);
  return NextResponse.json({ config: data });
}

export async function PUT(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const parsed = pricingUpdateSchema.safeParse(await readJson(req));
  if (!parsed.success) return handleZodError(parsed.error);
  const rows = PRICING_KEYS.map((k) => ({ config_key: k, config_value: parsed.data[k] }));
  const { error } = await auth.db.from("pricing_config").upsert(rows, { onConflict: "config_key" });
  if (error) return handleDbError(error);
  return NextResponse.json({ ok: true });
}
