import { NextResponse, type NextRequest } from "next/server";
import { getPublicAvailability } from "@/lib/data/availability";
import { handleDbError, jsonError } from "@/lib/errors";
import { addDays, isValidIsoDate } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const from = req.nextUrl.searchParams.get("from") ?? "";
  const to = req.nextUrl.searchParams.get("to") ?? "";
  if (!isValidIsoDate(from) || !isValidIsoDate(to) || to < from || to > addDays(from, 62)) {
    return jsonError(400, "Use ?from=YYYY-MM-DD&to=YYYY-MM-DD, at most 62 days apart.");
  }
  try {
    const slots = await getPublicAvailability(from, to);
    return NextResponse.json({ slots }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return handleDbError(e as { message?: string });
  }
}
