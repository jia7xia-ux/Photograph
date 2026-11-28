import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { BOOKING_STATUSES, bookingLabel, type BookingRow } from "@/types";
import { isValidIsoDate, monthGrid } from "@/lib/time";
import type { AnalyticsBooking } from "@/lib/analytics";

export async function listBookings(db: SupabaseClient, f: { q?: string; status?: string; date?: string }) {
  let q = db
    .from("bookings")
    .select("id, booking_number, customer_name, customer_notes, whatsapp, booking_date, time_slot, status, total_price, actual_amount, created_at")
    .order("booking_date", { ascending: false })
    .order("time_slot", { ascending: true })
    .limit(300);
  if (f.q) {
    const term = f.q.replace(/[%_,()*]/g, "").trim();
    if (term) q = q.or(`booking_number.ilike.*${term}*,customer_name.ilike.*${term}*`);
  }
  if (f.status && (BOOKING_STATUSES as readonly string[]).includes(f.status)) q = q.eq("status", f.status);
  if (f.date && isValidIsoDate(f.date)) q = q.eq("booking_date", f.date);
  const { data, error } = await q;
  if (error) throw error;
  return data as Pick<
    BookingRow,
    "id" | "booking_number" | "customer_name" | "customer_notes" | "whatsapp" | "booking_date" | "time_slot" | "status" | "total_price" | "actual_amount" | "created_at"
  >[];
}

export interface EventRow {
  id: string;
  action: string;
  admin_id: string | null;
  old_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
  created_at: string;
}

export async function getBookingDetail(db: SupabaseClient, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [b, e] = await Promise.all([
    db.from("bookings").select("*").eq("id", id).maybeSingle(),
    db.from("booking_events").select("*").eq("booking_id", id).order("created_at"),
  ]);
  if (b.error) throw b.error;
  if (e.error) throw e.error;
  if (!b.data) return null;
  return { booking: b.data as BookingRow, events: e.data as EventRow[] };
}

export async function analyticsRows(db: SupabaseClient): Promise<AnalyticsBooking[]> {
  const { data, error } = await db
    .from("bookings")
    .select("id, booking_number, customer_name, customer_notes, booking_date, time_slot, status, duration, people_count, environment, props_snapshot, total_price, actual_amount")
    .order("booking_date", { ascending: true })
    .limit(5000);
  if (error) throw error;
  return data.map((r) => ({
    ...r,
    time_slot: String(r.time_slot).slice(0, 5),
    duration: Number(r.duration),
    total_price: Number(r.total_price),
    actual_amount: r.actual_amount === null ? null : Number(r.actual_amount),
  })) as AnalyticsBooking[];
}

export interface AdminSlot {
  date: string;
  slot: string;
  isOpen: boolean;
  note: string | null;
  booking: { id: string; label: string; status: string } | null;
}

export async function getAdminMonth(db: SupabaseClient, year: number, month: number) {
  const days = monthGrid(year, month).filter(Boolean) as string[];
  const from = days[0];
  const to = days[days.length - 1];
  const [slots, avail, bookings] = await Promise.all([
    db.from("slot_definitions").select("slot, is_active, display_order").eq("is_active", true).order("display_order"),
    db.from("availability").select("booking_date, time_slot, is_open, admin_note").gte("booking_date", from).lte("booking_date", to),
    db
      .from("bookings")
      .select("id, booking_number, customer_name, customer_notes, booking_date, time_slot, status")
      .gte("booking_date", from)
      .lte("booking_date", to)
      .in("status", ["confirmed", "completed"]),
  ]);
  if (slots.error) throw slots.error;
  if (avail.error) throw avail.error;
  if (bookings.error) throw bookings.error;

  const k = (d: string, s: string) => `${d} ${String(s).slice(0, 5)}`;
  const availMap = new Map(avail.data.map((a) => [k(a.booking_date, a.time_slot), a]));
  const bookMap = new Map(bookings.data.map((b) => [k(b.booking_date, b.time_slot), b]));
  const out: AdminSlot[] = [];
  for (const d of days) {
    for (const s of slots.data) {
      const slot = String(s.slot).slice(0, 5);
      const a = availMap.get(k(d, slot));
      const b = bookMap.get(k(d, slot));
      out.push({
        date: d,
        slot,
        isOpen: a ? a.is_open : true,
        note: a?.admin_note ?? null,
        booking: b ? { id: b.id, label: bookingLabel(b), status: b.status } : null,
      });
    }
  }
  return { year, month, slots: slots.data.map((s) => String(s.slot).slice(0, 5)), days: out };
}
