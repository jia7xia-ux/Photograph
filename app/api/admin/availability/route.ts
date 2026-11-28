import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";
import { handleDbError, handleZodError, jsonError, readJson } from "@/lib/errors";
import { availabilitySchema } from "@/lib/validation/admin";
import { getAdminMonth } from "@/lib/data/admin";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const y = Number(req.nextUrl.searchParams.get("year"));
  const m = Number(req.nextUrl.searchParams.get("month"));
  if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12 || y < 2020 || y > 2100) {
    return jsonError(400, "Use ?year=YYYY&month=M");
  }
  try {
    return NextResponse.json(await getAdminMonth(auth.db, y, m));
  } catch (e) {
    return handleDbError(e as { message?: string });
  }
}

export async function PUT(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const parsed = availabilitySchema.safeParse(await readJson(req));
  if (!parsed.success) return handleZodError(parsed.error);
  const a = parsed.data;
  const { data, error } = await auth.db.rpc("set_slot_availability", {
    p_date: a.date,
    p_slot: a.slot,
    p_is_open: a.isOpen,
    p_note: a.note ?? null,
  });
  if (error) return handleDbError(error);
  return NextResponse.json(data);
}
