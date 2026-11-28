import { describe, expect, it } from "vitest";
import { prepareBooking, BookingInputError } from "@/lib/booking/prepare-booking";
import { adminBookingSchema as bookingRequestSchema } from "@/lib/validation/booking";
import type { PricingConfig } from "@/lib/pricing/calculate-price";

const config: PricingConfig = {
  baseHourlyRate: 50, minimumDuration: 1.5, maximumDuration: 6, durationStep: 0.5,
  peopleSurcharge: { 1: 0, 2: 10, 3: 20, 4: 30 }, indoorSurcharge: 0, outdoorSurcharge: 10, depositAmount: 30,
};
const teddy = "11111111-1111-4111-8111-111111111111";
const sash = "22222222-2222-4222-8222-222222222222";
const pricing = {
  config,
  props: [
    { id: teddy, slug: "teddy-bear", name: "Teddy Bear", price: 3 },
    { id: sash, slug: "sash", name: "Sash", price: 3 },
  ],
};
const slots = ["10:30", "14:00", "16:00"];
// 2026-12-01 09:00 in Singapore
const now = new Date("2026-12-01T01:00:00Z");

const raw = {
  customerName: "  Ada  ",
  whatsapp: "+65 9123 4567",
  date: "2026-12-05",
  slot: "14:00",
  duration: 2,
  peopleCount: 2,
  environment: "outdoor",
  propIds: [teddy, sash],
  notes: "",
};

describe("prepareBooking", () => {
  it("recalculates the price from the current rates and ignores any total sent", () => {
    const input = bookingRequestSchema.parse({ ...raw, estimatedTotal: 1 } as typeof raw);
    const { params } = prepareBooking(input, pricing, slots, now);
    expect(params.p_total_price).toBe(146);
    expect(params.p_deposit_amount).toBe(30);
    expect(params.p_balance_amount).toBe(116);
    expect(params.p_whatsapp).toBe("+6591234567");
    expect(params.p_customer_name).toBe("Ada");
    expect(params.p_props_snapshot).toEqual([
      { id: teddy, slug: "teddy-bear", name: "Teddy Bear", price: 3 },
      { id: sash, slug: "sash", name: "Sash", price: 3 },
    ]);
  });

  it("rejects a past date", () => {
    const input = bookingRequestSchema.parse({ ...raw, date: "2026-11-30" });
    expect(() => prepareBooking(input, pricing, slots, now)).toThrow(BookingInputError);
  });

  it("rejects a slot earlier today", () => {
    const input = bookingRequestSchema.parse({ ...raw, date: "2026-12-01", slot: "10:30" });
    expect(() => prepareBooking(input, pricing, slots, now)).not.toThrow();
    const late = new Date("2026-12-01T03:00:00Z"); // 11:00 SG
    expect(() => prepareBooking(input, pricing, slots, late)).toThrow(BookingInputError);
  });

  it("rejects an unknown slot", () => {
    const input = bookingRequestSchema.parse({ ...raw, slot: "12:00" });
    expect(() => prepareBooking(input, pricing, slots, now)).toThrow(BookingInputError);
  });

  it("rejects bad durations from a tampered request", () => {
    const input = bookingRequestSchema.parse({ ...raw, duration: 0.5 });
    expect(() => prepareBooking(input, pricing, slots, now)).toThrow(BookingInputError);
  });

  it("name and WhatsApp are optional; a WhatsApp number, if given, must be valid", () => {
    const { customerName, whatsapp, ...rest } = raw;
    void customerName;
    void whatsapp;
    const input = bookingRequestSchema.parse(rest);
    const { params } = prepareBooking(input, pricing, slots, now);
    expect(params.p_customer_name).toBeNull();
    expect(params.p_whatsapp).toBeNull();
    expect(bookingRequestSchema.safeParse({ ...raw, whatsapp: "abc" }).success).toBe(false);
  });
});
