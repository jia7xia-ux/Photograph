import { runBookingAction } from "@/lib/booking/admin-actions";

export const dynamic = "force-dynamic";

export function POST(req: Request, { params }: { params: { id: string } }) {
  return runBookingAction(req, params.id, "complete");
}
