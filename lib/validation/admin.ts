import { z } from "zod";
import { PRICING_KEYS } from "@/lib/pricing/config";
import { SETTING_KEYS } from "@/lib/settings";
import { isValidIsoDate } from "@/lib/time";

const money = z.number().finite().min(0).max(100000).multipleOf(0.01);

export const reasonSchema = z.object({ reason: z.string().trim().max(500).optional() });

/** Amount actually charged, entered after the shoot. */
export const amountSchema = z.object({
  actualAmount: money,
  note: z.string().trim().max(500).optional(),
});

export const pricingUpdateSchema = z
  .object(Object.fromEntries(PRICING_KEYS.map((k) => [k, money])) as Record<(typeof PRICING_KEYS)[number], typeof money>)
  .superRefine((v, ctx) => {
    if (v.minimum_duration <= 0) ctx.addIssue({ code: "custom", message: "Minimum duration must be above 0." });
    if (v.maximum_duration < v.minimum_duration)
      ctx.addIssue({ code: "custom", message: "Maximum duration must be at least the minimum." });
    if (v.maximum_duration > 12) ctx.addIssue({ code: "custom", message: "Maximum duration is 12 hours." });
    const half = (n: number) => Math.round(n * 100) % 50 === 0;
    if (v.duration_step <= 0 || !half(v.duration_step) || !half(v.minimum_duration) || !half(v.maximum_duration))
      ctx.addIssue({ code: "custom", message: "Durations and step must be in half hours." });
    if (Math.round((v.maximum_duration - v.minimum_duration) * 100) % Math.round(v.duration_step * 100) !== 0)
      ctx.addIssue({ code: "custom", message: "Maximum must be reachable from minimum in steps." });
  });

export const propCreateSchema = z.object({
  name: z.string().trim().min(1).max(60),
  nameZh: z.string().trim().max(60).optional(),
  slug: z.string().trim().regex(/^[a-z0-9-]{1,40}$/, "Use lowercase letters, numbers and dashes."),
  price: money,
  isActive: z.boolean().default(true),
  displayOrder: z.number().int().min(0).max(1000).default(0),
});

export const propUpdateSchema = propCreateSchema.partial().omit({ slug: true });

export const settingsUpdateSchema = z
  .object(Object.fromEntries(SETTING_KEYS.map((k) => [k, z.string().max(5000)])) as Record<(typeof SETTING_KEYS)[number], z.ZodString>)
  .partial()
  .superRefine((v, ctx) => {
    if (v.whatsapp_number !== undefined && v.whatsapp_number !== "" && !/^[0-9]{8,15}$/.test(v.whatsapp_number))
      ctx.addIssue({ code: "custom", message: "WhatsApp number: digits only, with country code, e.g. 6591973025." });
  });

export const availabilitySchema = z.object({
  date: z.string().refine(isValidIsoDate),
  slot: z.string().regex(/^\d{2}:\d{2}$/),
  isOpen: z.boolean(),
  note: z.string().trim().max(500).optional(),
});

export const photoUpdateSchema = z.object({
  title: z.string().trim().max(120).optional(),
  category: z.string().regex(/^[a-z0-9-]{1,40}$/).optional(),
  isPublished: z.boolean().optional(),
  displayOrder: z.number().int().min(0).max(100000).optional(),
});

export const photoCreateSchema = z.object({
  originalPath: z.string().regex(/^[0-9]{4}\/[0-9a-f-]{36}\.(jpg|png|webp)$/),
  title: z.string().trim().max(120).default(""),
  category: z.string().regex(/^[a-z0-9-]{1,40}$/),
  isPublished: z.boolean().default(false),
});

export const categorySchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{1,40}$/),
  label: z.string().trim().min(1).max(60),
  displayOrder: z.number().int().min(0).max(1000).default(0),
});
