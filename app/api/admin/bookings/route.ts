import { NextResponse, type NextRequest } from "next/server";
import { adminBookingSchema } from "@/lib/validation/booking";
import { getPublicPricing, getSlots } from "@/lib/data/public";
import { prepareBooking, BookingInputError } from "@/lib/booking/prepare-booking";
import { handleDbError, handleZodError, jsonError, readJson } from "@/lib/errors";
import { requireAdminApi } from "@/lib/auth/admin";
import { listBookings } from "@/lib/data/admin";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const sp = req.nextUrl.searchParams;
  try {
    const bookings = await listBookings(auth.db, {
      q: sp.get("q") ?? undefined,
      status: sp.get("status") ?? undefined,
      date: sp.get("date") ?? undefined,
    });
    return NextResponse.json({ bookings });
  } catch (e) {
    return handleDbError(e as { message?: string });
  }
}

/** Enter a booking once the customer has paid the deposit. Locks the slot. */
export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const parsed = adminBookingSchema.safeParse(await readJson(req));
  if (!parsed.success) return handleZodError(parsed.error);

  let prepared;
  try {
    const [pricing, slots] = await Promise.all([getPublicPricing(), getSlots()]);
    prepared = prepareBooking(parsed.data, pricing, slots);
  } catch (e) {
    if (e instanceof BookingInputError) return jsonError(400, e.message, e.code);
    return handleDbError(e as { message?: string });
  }

  const { data, error } = await auth.db.rpc("admin_create_booking", prepared.params);
  if (error) return handleDbError(error);
  return NextResponse.json(data, { status: 201 });
}
