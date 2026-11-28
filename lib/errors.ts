import { NextResponse } from "next/server";
import { ZodError } from "zod";

// Business errors raised by the SQL functions (raise exception '<code>').
const DB_ERRORS: Record<string, [number, string]> = {
  not_authorized: [403, "You do not have permission to do this."],
  booking_not_found: [404, "Booking not found."],
  invalid_status: [409, "This action is not allowed for the booking's current status."],
  slot_unavailable: [409, "This date and time is not available."],
  slot_taken: [409, "This date and time already has a booking."],
  shoot_not_finished: [400, "You can record the amount once the shoot date has arrived."],
  invalid_amount: [400, "Please enter a valid amount."],
  slot_has_confirmed_booking: [409, "This slot has a booking. Cancel that booking first."],
  date_in_past: [400, "That date has already passed."],
  invalid_slot: [400, "Unknown time slot."],
};

export function dbErrorCode(err: { message?: string; code?: string } | null | undefined): string | null {
  if (!err?.message) return null;
  const m = err.message.trim();
  return m in DB_ERRORS ? m : null;
}

export function jsonError(status: number, message: string, code?: string) {
  return NextResponse.json({ error: { message, code } }, { status });
}

export function handleDbError(err: { message?: string; code?: string } | null | undefined) {
  const code = dbErrorCode(err);
  if (code) {
    const [status, message] = DB_ERRORS[code];
    return jsonError(status, message, code);
  }
  if (err?.code === "42501") return jsonError(403, "You do not have permission to do this.", "not_authorized");
  console.error("Database error", err);
  return jsonError(500, "Something went wrong. Please try again.");
}

export function handleZodError(err: ZodError) {
  const first = err.issues[0];
  return jsonError(400, first?.message || "Invalid request.", "invalid_input");
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}
