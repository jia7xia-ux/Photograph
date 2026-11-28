import "server-only";
import { createSupabasePublicClient } from "@/lib/supabase/server";
import type { SlotAvailability, SlotStatus } from "@/types";

export async function getPublicAvailability(from: string, to: string): Promise<SlotAvailability[]> {
  const db = createSupabasePublicClient();
  const { data, error } = await db.rpc("get_public_availability", { p_from: from, p_to: to });
  if (error) throw error;
  return (data as { slot_date: string; slot_time: string; slot_status: SlotStatus }[]).map((r) => ({
    date: r.slot_date,
    slot: r.slot_time.slice(0, 5),
    status: r.slot_status,
  }));
}
