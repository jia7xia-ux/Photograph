"use client";

import { useMemo, useState } from "react";
import {
  calculatePrice,
  durationOptions,
  type PriceResult,
} from "@/lib/pricing/calculate-price";
import type { PublicPricing } from "@/types";
import type { ShootSelection } from "@/lib/pricing/selection";

export type { ShootSelection };

export function useShootSelection(pricing: PublicPricing, initial: Partial<ShootSelection> = {}) {
  const durations = useMemo(() => durationOptions(pricing.config), [pricing.config]);
  const [sel, setSel] = useState<ShootSelection>({
    duration: initial.duration ?? durations[0] ?? 1.5,
    peopleCount: initial.peopleCount ?? 1,
    environment: initial.environment ?? "indoor",
    propIds: initial.propIds ?? [],
  });

  const result: PriceResult | null = useMemo(() => {
    try {
      return calculatePrice(pricing.config, pricing.props, sel);
    } catch {
      return null;
    }
  }, [pricing, sel]);

  const toggleProp = (id: string) =>
    setSel((s) => ({ ...s, propIds: s.propIds.includes(id) ? s.propIds.filter((x) => x !== id) : [...s.propIds, id] }));

  return { sel, setSel, toggleProp, result, durations };
}
