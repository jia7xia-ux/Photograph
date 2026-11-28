import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";
import { handleDbError, jsonError } from "@/lib/errors";
import { getBookingDetail } from "@/lib/data/admin";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  try {
    const detail = await getBookingDetail(auth.db, params.id);
    if (!detail) return jsonError(404, "Booking not found.");
    return NextResponse.json(detail);
  } catch (e) {
    return handleDbError(e as { message?: string });
  }
}
