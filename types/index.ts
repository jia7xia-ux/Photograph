import type { PricingConfig, PriceProp } from "@/lib/pricing/calculate-price";

export interface PublicProp extends PriceProp {
  imageUrl: string | null;
}

export interface PublicPricing {
  config: PricingConfig;
  props: PublicProp[];
}

export interface PhotoCategory {
  slug: string;
  label: string;
}

export interface GalleryPhoto {
  id: string;
  title: string;
  category: string;
  width: number | null;
  height: number | null;
  thumbUrl: string;
  displayUrl: string;
}

export type SlotStatus = "available" | "booked" | "closed" | "past";

export interface SlotAvailability {
  date: string;
  slot: string;
  status: SlotStatus;
}

export const BOOKING_STATUSES = ["confirmed", "completed", "cancelled"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const STATUS_LABELS: Record<BookingStatus, string> = {
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
};

export interface BookingRow {
  id: string;
  booking_number: string;
  customer_name: string | null;
  whatsapp: string | null;
  booking_date: string;
  time_slot: string;
  duration: number | string;
  people_count: number;
  environment: "indoor" | "outdoor";
  props_snapshot: { id: string; slug: string; name: string; price: number }[];
  price_snapshot: Record<string, unknown>;
  total_price: number | string;
  deposit_amount: number | string;
  balance_amount: number | string;
  actual_amount: number | string | null;
  completed_at: string | null;
  status: BookingStatus;
  customer_notes: string | null;
  created_at: string;
  updated_at: string;
}

/** Label for a booking when the customer name was left empty. */
export function bookingLabel(b: { customer_name: string | null; customer_notes?: string | null; booking_number: string }): string {
  if (b.customer_name) return b.customer_name;
  const note = b.customer_notes?.split("\n")[0].trim();
  if (note) return note.length > 40 ? `${note.slice(0, 40)}…` : note;
  return b.booking_number;
}
