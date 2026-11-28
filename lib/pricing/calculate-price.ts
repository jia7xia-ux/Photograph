/**
 * The single place where a shoot price is calculated.
 * Used by the live calculator in the browser and again on the server when a
 * booking request is saved (the browser's total is never trusted).
 *
 * Total = (base + people surcharge + environment surcharge) x duration + props
 * Deposit = fixed amount (never more than the total); Balance = Total - Deposit
 *
 * All arithmetic is done in integer cents to avoid floating point errors.
 */

export type Environment = "indoor" | "outdoor";
export type PeopleCount = 1 | 2 | 3 | 4;

export interface PricingConfig {
  baseHourlyRate: number;
  minimumDuration: number;
  maximumDuration: number;
  durationStep: number;
  peopleSurcharge: Record<PeopleCount, number>;
  indoorSurcharge: number;
  outdoorSurcharge: number;
  depositAmount: number;
}

export interface PriceProp {
  id: string;
  slug: string;
  name: string;
  price: number;
  /** Display only; never part of the price snapshot. */
  nameZh?: string | null;
  imagePath?: string | null;
}

export interface PriceInput {
  duration: number;
  peopleCount: number;
  environment: Environment;
  propIds: string[];
}

export interface PriceSnapshot {
  currency: "SGD";
  calculated_at: string;
  duration: number;
  people_count: number;
  environment: Environment;
  rates: {
    base_hourly_rate: number;
    people_surcharge_per_hour: number;
    environment_surcharge_per_hour: number;
    deposit_amount: number;
  };
  props: { id: string; slug: string; name: string; price: number }[];
  base_fee: number;
  people_fee: number;
  environment_fee: number;
  props_fee: number;
  total_price: number;
  deposit_amount: number;
  balance_amount: number;
}

export interface PriceResult {
  base_fee: number;
  people_fee: number;
  environment_fee: number;
  props_fee: number;
  total_price: number;
  deposit_amount: number;
  balance_amount: number;
  price_snapshot: PriceSnapshot;
}

export class PriceInputError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "PriceInputError";
  }
}

const toCents = (n: number) => Math.round(n * 100);
const fromCents = (c: number) => c / 100;

/** Multiply an hourly rate (cents) by a duration counted in half hours. */
const hourlyCents = (rateCents: number, halfHours: number) => Math.round((rateCents * halfHours) / 2);

export function durationOptions(config: PricingConfig): number[] {
  const out: number[] = [];
  const step = toCents(config.durationStep);
  if (step <= 0) return out;
  for (let c = toCents(config.minimumDuration); c <= toCents(config.maximumDuration); c += step) {
    out.push(fromCents(c));
  }
  return out;
}

export function validatePriceInput(config: PricingConfig, props: PriceProp[], input: PriceInput): void {
  const d = toCents(input.duration);
  const min = toCents(config.minimumDuration);
  const max = toCents(config.maximumDuration);
  const step = toCents(config.durationStep);
  if (!Number.isFinite(input.duration) || d < min || d > max || step <= 0 || (d - min) % step !== 0) {
    throw new PriceInputError("invalid_duration", "Duration is not one of the available options.");
  }
  if (d % 50 !== 0) {
    throw new PriceInputError("invalid_duration", "Duration must be in half hours.");
  }
  if (![1, 2, 3, 4].includes(input.peopleCount)) {
    throw new PriceInputError("invalid_people", "Number of people must be 1 to 4.");
  }
  if (input.environment !== "indoor" && input.environment !== "outdoor") {
    throw new PriceInputError("invalid_environment", "Environment must be indoor or outdoor.");
  }
  const ids = new Set(props.map((p) => p.id));
  if (new Set(input.propIds).size !== input.propIds.length) {
    throw new PriceInputError("invalid_props", "A prop was selected twice.");
  }
  for (const id of input.propIds) {
    if (!ids.has(id)) throw new PriceInputError("invalid_props", "A selected prop is not available.");
  }
}

export function calculatePrice(
  config: PricingConfig,
  activeProps: PriceProp[],
  input: PriceInput,
  now: Date = new Date(),
): PriceResult {
  validatePriceInput(config, activeProps, input);

  const halfHours = Math.round(input.duration * 2);
  const people = input.peopleCount as PeopleCount;
  const envRate = input.environment === "outdoor" ? config.outdoorSurcharge : config.indoorSurcharge;

  const baseC = hourlyCents(toCents(config.baseHourlyRate), halfHours);
  const peopleC = hourlyCents(toCents(config.peopleSurcharge[people] ?? 0), halfHours);
  const envC = hourlyCents(toCents(envRate), halfHours);

  const chosen = activeProps
    .filter((p) => input.propIds.includes(p.id))
    .sort((a, b) => input.propIds.indexOf(a.id) - input.propIds.indexOf(b.id));
  const propsC = chosen.reduce((sum, p) => sum + toCents(p.price), 0);

  const totalC = baseC + peopleC + envC + propsC;
  const depositC = Math.min(toCents(config.depositAmount), totalC);
  const balanceC = totalC - depositC;

  const r = {
    base_fee: fromCents(baseC),
    people_fee: fromCents(peopleC),
    environment_fee: fromCents(envC),
    props_fee: fromCents(propsC),
    total_price: fromCents(totalC),
    deposit_amount: fromCents(depositC),
    balance_amount: fromCents(balanceC),
  };

  return {
    ...r,
    price_snapshot: {
      currency: "SGD",
      calculated_at: now.toISOString(),
      duration: input.duration,
      people_count: input.peopleCount,
      environment: input.environment,
      rates: {
        base_hourly_rate: config.baseHourlyRate,
        people_surcharge_per_hour: config.peopleSurcharge[people] ?? 0,
        environment_surcharge_per_hour: envRate,
        deposit_amount: config.depositAmount,
      },
      props: chosen.map((p) => ({ id: p.id, slug: p.slug, name: p.name, price: p.price })),
      ...r,
    },
  };
}

export function formatSGD(n: number): string {
  const whole = Number.isInteger(n);
  return `S$${n.toLocaleString("en-SG", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`;
}
