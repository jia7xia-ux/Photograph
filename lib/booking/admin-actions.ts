import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/admin";
import { handleDbError, handleZodError, jsonError, readJson } from "@/lib/errors";
import { amountSchema, reasonSchema } from "@/lib/validation/admin";

const uuid = z.string().uuid();

type Action = "cancel" | "complete" | "amount";

/** Shared handler for the admin booking actions; all changes go through SQL functions. */
export async function runBookingAction(req: Request, id: string, action: Action) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  if (!uuid.safeParse(id).success) return jsonError(404, "Booking not found.");
  const body = (await readJson(req)) ?? {};

  let fn: string;
  let args: Record<string, unknown>;
  if (action === "cancel") {
    const parsed = reasonSchema.safeParse(body);
    if (!parsed.success) return handleZodError(parsed.error);
    fn = "cancel_booking";
    args = { p_booking_id: id, p_reason: parsed.data.reason ?? null };
  } else {
    const parsed = amountSchema.safeParse(body);
    if (!parsed.success) return handleZodError(parsed.error);
    fn = action === "complete" ? "complete_booking" : "update_actual_amount";
    args = { p_booking_id: id, p_actual_amount: parsed.data.actualAmount, p_note: parsed.data.note ?? null };
  }

  const { data, error } = await auth.db.rpc(fn, args);
  if (error) return handleDbError(error);
  return NextResponse.json(data);
}
