import { describe, expect, it } from "vitest";
import {
  calculatePrice,
  durationOptions,
  PriceInputError,
  type PriceProp,
  type PriceInput,
} from "@/lib/pricing/calculate-price";
import { pricingConfigFromRows } from "@/lib/pricing/config";

// Same values as supabase/seed.sql
const config = pricingConfigFromRows([
  { config_key: "base_hourly_rate", config_value: "50.00" },
  { config_key: "minimum_duration", config_value: "1.50" },
  { config_key: "maximum_duration", config_value: "6.00" },
  { config_key: "duration_step", config_value: "0.50" },
  { config_key: "people_surcharge_1", config_value: "0.00" },
  { config_key: "people_surcharge_2", config_value: "10.00" },
  { config_key: "people_surcharge_3", config_value: "20.00" },
  { config_key: "people_surcharge_4", config_value: "30.00" },
  { config_key: "indoor_surcharge", config_value: "0.00" },
  { config_key: "outdoor_surcharge", config_value: "10.00" },
  { config_key: "deposit_amount", config_value: "30.00" },
]);

const props: PriceProp[] = [
  { id: "p-teddy", slug: "teddy-bear", name: "Teddy Bear", price: 3 },
  { id: "p-lion", slug: "small-lion", name: "Small Lion", price: 3 },
  { id: "p-balloons", slug: "balloons", name: "Balloons", price: 3 },
  { id: "p-bouquet", slug: "bouquet", name: "Bouquet", price: 3 },
  { id: "p-sash", slug: "sash", name: "Sash", price: 3 },
  { id: "p-gown", slug: "graduation-gown", name: "Graduation Gown", price: 12 },
];

describe("calculatePrice: required cases from the brief", () => {
  const cases = [
    { people: 1, env: "indoor", duration: 1.5, props: [], total: 75 },
    { people: 1, env: "indoor", duration: 1.5, props: ["p-teddy"], total: 78 },
    { people: 2, env: "indoor", duration: 2, props: [], total: 120 },
    { people: 2, env: "outdoor", duration: 2, props: [], total: 140 },
    { people: 2, env: "outdoor", duration: 2, props: ["p-teddy", "p-sash"], total: 146 },
    // PENDING CONFIRMATION: the brief lists S$222 for this case, but its own rate
    // table (4 people +S$30/h, outdoor +S$10/h) and formula give
    // (50 + 30 + 10) x 3 + 12 = S$282. The rate table is kept; see README.
    { people: 4, env: "outdoor", duration: 3, props: ["p-gown"], total: 282 },
  ] as const;

  for (const c of cases) {
    it(`${c.people}p ${c.env} ${c.duration}h [${c.props.join(",")}] = S$${c.total}`, () => {
      const r = calculatePrice(config, props, {
        peopleCount: c.people,
        environment: c.env,
        duration: c.duration,
        propIds: [...c.props],
      });
      expect(r.total_price).toBe(c.total);
      expect(r.deposit_amount).toBe(30);
      expect(r.balance_amount).toBe(c.total - 30);
    });
  }
});

describe("calculatePrice: breakdown and rules", () => {
  it("splits the fee into its parts", () => {
    const r = calculatePrice(config, props, {
      peopleCount: 4,
      environment: "outdoor",
      duration: 3,
      propIds: ["p-gown"],
    });
    expect(r.base_fee).toBe(150);
    expect(r.people_fee).toBe(90);
    expect(r.environment_fee).toBe(30);
    expect(r.props_fee).toBe(12);
    expect(r.total_price).toBe(282);
    expect(r.base_fee + r.people_fee + r.environment_fee + r.props_fee).toBe(r.total_price);
  });

  it("charges the sash S$3, not S$5", () => {
    const r = calculatePrice(config, props, { peopleCount: 1, environment: "indoor", duration: 1.5, propIds: ["p-sash"] });
    expect(r.props_fee).toBe(3);
  });

  it("charges props once, not per hour", () => {
    const a = calculatePrice(config, props, { peopleCount: 1, environment: "indoor", duration: 1.5, propIds: ["p-gown"] });
    const b = calculatePrice(config, props, { peopleCount: 1, environment: "indoor", duration: 6, propIds: ["p-gown"] });
    expect(a.props_fee).toBe(12);
    expect(b.props_fee).toBe(12);
  });

  it("allows all props together", () => {
    const r = calculatePrice(config, props, {
      peopleCount: 1,
      environment: "indoor",
      duration: 1.5,
      propIds: props.map((p) => p.id),
    });
    expect(r.props_fee).toBe(27);
    expect(r.price_snapshot.props).toHaveLength(6);
  });

  it("offers 1.5h to 6h in half hours", () => {
    expect(durationOptions(config)).toEqual([1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6]);
  });

  it("uses new prices when the config changes", () => {
    const cheaper = { ...config, baseHourlyRate: 60 };
    const r = calculatePrice(cheaper, props, { peopleCount: 1, environment: "indoor", duration: 2, propIds: [] });
    expect(r.total_price).toBe(120);
  });

  it("keeps cents exact", () => {
    const odd = { ...config, baseHourlyRate: 50.05 };
    const r = calculatePrice(odd, props, { peopleCount: 1, environment: "indoor", duration: 1.5, propIds: [] });
    expect(r.total_price).toBe(75.08);
    expect(r.balance_amount).toBe(45.08);
  });

  it("stores a full snapshot", () => {
    const r = calculatePrice(config, props, { peopleCount: 2, environment: "outdoor", duration: 2, propIds: ["p-teddy"] });
    expect(r.price_snapshot).toMatchObject({
      currency: "SGD",
      rates: { base_hourly_rate: 50, people_surcharge_per_hour: 10, environment_surcharge_per_hour: 10, deposit_amount: 30 },
      total_price: 143,
      props: [{ slug: "teddy-bear", price: 3 }],
    });
  });
});

describe("calculatePrice: rejects bad input", () => {
  const base = { peopleCount: 1, environment: "indoor" as const, duration: 2, propIds: [] as string[] };
  const bad = [
    ["duration below minimum", { ...base, duration: 1 }],
    ["duration above maximum", { ...base, duration: 6.5 }],
    ["duration off step", { ...base, duration: 2.25 }],
    ["5 people", { ...base, peopleCount: 5 }],
    ["0 people", { ...base, peopleCount: 0 }],
    ["unknown environment", { ...base, environment: "studio" as unknown as "indoor" }],
    ["unknown prop", { ...base, propIds: ["nope"] }],
    ["duplicate prop", { ...base, propIds: ["p-teddy", "p-teddy"] }],
  ] as const;
  for (const [name, input] of bad) {
    it(name, () => {
      expect(() => calculatePrice(config, props, input as unknown as PriceInput)).toThrow(PriceInputError);
    });
  }

  it("rejects an inactive prop (not in the active list)", () => {
    const active = props.filter((p) => p.id !== "p-lion");
    expect(() => calculatePrice(config, active, { ...base, propIds: ["p-lion"] })).toThrow(PriceInputError);
  });
});
