import { calculatePrice, PriceInputError, type PricingConfig, type PriceProp } from "@/lib/pricing/calculate-price";
import { isSlotInPast } from "@/lib/time";
import type { BookingInput } from "@/lib/validation/booking";

export class BookingInputError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
  }
}

/**
 * Turns a validated request into the arguments for create_booking_request.
 * The price is always recalculated here from the current config; any total
 * sent by the browser is ignored.
 */
export function prepareBooking(
  input: BookingInput,
  pricing: { config: PricingConfig; props: PriceProp[] },
  slots: string[],
  now: Date = new Date(),
) {
  if (!slots.includes(input.slot)) {
    throw new BookingInputError("invalid_slot", "Please choose one of the available times.");
  }
  if (isSlotInPast(input.date, input.slot, now)) {
    throw new BookingInputError("date_in_past", "That date and time has already passed.");
  }

  let price;
  try {
    price = calculatePrice(
      pricing.config,
      pricing.props,
      {
        duration: input.duration,
        peopleCount: input.peopleCount,
        environment: input.environment,
        propIds: input.propIds,
      },
      now,
    );
  } catch (e) {
    if (e instanceof PriceInputError) throw new BookingInputError(e.code, e.message);
    throw e;
  }

  return {
    params: {
      p_customer_name: input.customerName || null,
      p_whatsapp: input.whatsapp || null,
      p_booking_date: input.date,
      p_time_slot: input.slot,
      p_duration: input.duration,
      p_people_count: input.peopleCount,
      p_environment: input.environment,
      p_props_snapshot: price.price_snapshot.props,
      p_price_snapshot: price.price_snapshot,
      p_total_price: price.total_price,
      p_deposit_amount: price.deposit_amount,
      p_balance_amount: price.balance_amount,
      p_customer_notes: input.notes || null,
    },
    price,
  };
}
