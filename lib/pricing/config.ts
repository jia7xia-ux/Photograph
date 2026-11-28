import type { PricingConfig, PriceProp } from "./calculate-price";

export interface PricingConfigRow {
  config_key: string;
  config_value: number | string;
}

export interface PropRow {
  id: string;
  slug: string;
  name: string;
  price: number | string;
  name_zh?: string | null;
  image_path?: string | null;
  is_active?: boolean;
  display_order?: number;
}

export const PRICING_KEYS = [
  "base_hourly_rate",
  "minimum_duration",
  "maximum_duration",
  "duration_step",
  "people_surcharge_1",
  "people_surcharge_2",
  "people_surcharge_3",
  "people_surcharge_4",
  "indoor_surcharge",
  "outdoor_surcharge",
  "deposit_amount",
] as const;

export type PricingKey = (typeof PRICING_KEYS)[number];

export class PricingConfigError extends Error {}

/** Turn pricing_config rows into a PricingConfig. Throws if a key is missing. */
export function pricingConfigFromRows(rows: PricingConfigRow[]): PricingConfig {
  const map = new Map(rows.map((r) => [r.config_key, Number(r.config_value)]));
  const get = (k: PricingKey) => {
    const v = map.get(k);
    if (v === undefined || !Number.isFinite(v)) {
      throw new PricingConfigError(`Missing pricing config: ${k}. Run supabase/seed.sql.`);
    }
    return v;
  };
  return {
    baseHourlyRate: get("base_hourly_rate"),
    minimumDuration: get("minimum_duration"),
    maximumDuration: get("maximum_duration"),
    durationStep: get("duration_step"),
    peopleSurcharge: {
      1: get("people_surcharge_1"),
      2: get("people_surcharge_2"),
      3: get("people_surcharge_3"),
      4: get("people_surcharge_4"),
    },
    indoorSurcharge: get("indoor_surcharge"),
    outdoorSurcharge: get("outdoor_surcharge"),
    depositAmount: get("deposit_amount"),
  };
}

export function propsFromRows(rows: PropRow[]): PriceProp[] {
  return rows
    .filter((r) => r.is_active !== false)
    .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
    .map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      price: Number(r.price),
      nameZh: r.name_zh ?? null,
      imagePath: r.image_path ?? null,
    }));
}
