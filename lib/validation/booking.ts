import { z } from "zod";
import { isValidIsoDate } from "@/lib/time";

export const whatsappSchema = z
  .string()
  .trim()
  .transform((s) => s.replace(/[\s()-]/g, ""))
  .refine((s) => /^\+?[0-9]{8,15}$/.test(s), "Please enter a valid WhatsApp number (8 to 15 digits).");

const bookingBase = {
  // Optional: the admin may enter a booking with only the shoot details.
  customerName: z.string().trim().max(80).optional().default(""),
  whatsapp: z.union([z.literal(""), whatsappSchema]).optional().default(""),
  date: z.string().refine(isValidIsoDate, "Invalid date."),
  slot: z.string().regex(/^\d{2}:\d{2}$/, "Invalid time."),
  duration: z.number().finite(),
  peopleCount: z.number().int(),
  environment: z.enum(["indoor", "outdoor"]),
  propIds: z.array(z.string().uuid()).max(20),
  notes: z.string().trim().max(1000).optional().default(""),
};

/** Booking entered by the admin once the customer has paid the deposit. */
export const adminBookingSchema = z.object(bookingBase);

export type BookingInput = z.infer<typeof adminBookingSchema>;
