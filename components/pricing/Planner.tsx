"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { formatSGD } from "@/lib/pricing/calculate-price";
import type { PublicPricing } from "@/types";
import { useShootSelection } from "./useShootSelection";
import { PropIcon } from "./PropIcon";
import { Sprig } from "./Sprig";

const PEOPLE = [1, 2, 3, 4];

/** Live price calculator. Every choice is a button (brand rule). */
export function Planner({ pricing }: { pricing: PublicPricing }) {
  const { sel, setSel, toggleProp, result, durations } = useShootSelection(pricing);
  const r = result;
  // Phone: hide the floating total once the full breakdown is on screen.
  const breakdown = useRef<HTMLElement>(null);
  const [breakdownVisible, setBreakdownVisible] = useState(false);
  useEffect(() => {
    const el = breakdown.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setBreakdownVisible(e.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const legend = (n: number, t: string) => (
    <legend className="pl-legend">
      <i>0{n} —</i>
      {t}
    </legend>
  );

  return (
    <section className="planner border-t border-line" aria-label="Price calculator">
      <div className="mx-auto grid max-w-[1240px] items-start gap-[clamp(24px,3.5vw,52px)] px-7 py-[clamp(48px,7vw,88px)] sm:px-[4vw] md:grid-cols-2 lg:grid-cols-[minmax(0,.8fr)_minmax(0,1.55fr)_minmax(0,.85fr)]">
        <div className="relative text-center md:col-span-2 md:text-center lg:col-span-1 lg:pt-14 lg:text-left">
          <p className="pl-eye justify-center lg:justify-start">Pricing</p>
          <h2 className="mt-3.5 text-[clamp(42px,4.6vw,60px)] font-light leading-[1.05] text-ink">Plan Your Session</h2>
          <p className="mx-auto mt-4 max-w-[220px] text-[19px] leading-[1.45] text-ink-mid lg:mx-0">Create your own photography experience</p>
          <Sprig className="pointer-events-none absolute -left-8 top-[300px] hidden w-[260px] opacity-55 lg:block" />
        </div>

        <div className="grid gap-[30px]">
          <fieldset>
            {legend(1, "Duration")}
            <div className="grid grid-cols-5 gap-2">
              {durations.map((d) => (
                <button key={d} type="button" className="popt" aria-pressed={sel.duration === d} onClick={() => setSel((s) => ({ ...s, duration: d }))}>
                  {d}h
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            {legend(2, "People")}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PEOPLE.map((n) => (
                <button key={n} type="button" className="popt" aria-pressed={sel.peopleCount === n} onClick={() => setSel((s) => ({ ...s, peopleCount: n }))}>
                  {n === 1 ? "1 Person" : `${n} People`}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            {legend(3, "Environment")}
            <div className="grid grid-cols-2 gap-2">
              {(["indoor", "outdoor"] as const).map((e) => (
                <button key={e} type="button" className="popt capitalize" aria-pressed={sel.environment === e} onClick={() => setSel((s) => ({ ...s, environment: e }))}>
                  {e}
                </button>
              ))}
            </div>
          </fieldset>

          {pricing.props.length > 0 && (
            <fieldset>
              {legend(4, "Props")}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {pricing.props.map((p) => (
                  <button key={p.id} type="button" className="pcard" aria-pressed={sel.propIds.includes(p.id)} onClick={() => toggleProp(p.id)}>
                    <div className="relative grid aspect-[4/3] place-items-center bg-gradient-to-br from-[#f4ece4] to-[#e6d6c8]">
                      {p.imageUrl ? <Image src={p.imageUrl} alt="" fill sizes="200px" className="object-cover" /> : <PropIcon slug={p.slug} />}
                    </div>
                    <b className="mt-2.5 block text-[17px] font-medium text-ink">{p.name}</b>
                    <span className="mb-3 mt-0.5 block text-[15px] text-ink-mid">+{formatSGD(p.price)}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          )}
        </div>

        {/* Phone: shown below the choices. Larger screens: a sticky column on the right. */}
        <aside
          ref={breakdown}
          className="border-t border-line pt-8 md:sticky md:top-24 md:border-l md:border-t-0 md:pl-[clamp(20px,3vw,40px)] md:pt-14"
          aria-live="polite"
        >
          {r && (
            <>
              <div className="text-sm uppercase tracking-[.18em] text-ink-muted">Your estimated price</div>
              <div className="mb-7 mt-3.5 text-[clamp(52px,6vw,78px)] font-light leading-none text-ink">{formatSGD(r.total_price)}</div>
              <dl className="text-[17px] text-ink-mid">
                <Row k="Photography Fee" v={r.base_fee} />
                <Row k="Additional People Fee" v={r.people_fee} />
                <Row k="Outdoor Fee" v={r.environment_fee} />
                <Row k="Props Fee" v={r.props_fee} />
                <div className="mt-5 border-t border-line pt-5">
                  <Row k="Deposit" v={r.deposit_amount} />
                  <Row k="Remaining Balance" v={r.balance_amount} />
                </div>
              </dl>
            </>
          )}
        </aside>
      </div>

      {/* Phone: the total stays in view while choosing. Kept on the left, because the
          bottom-right corner can be covered by the host's badge. */}
      {r && (
        <div
          className={`fixed inset-x-0 bottom-0 z-30 border-t border-line bg-cream px-7 pb-[max(10px,env(safe-area-inset-bottom))] pt-2.5 transition-transform duration-300 md:hidden ${
            breakdownVisible ? "translate-y-full" : ""
          }`}
          aria-hidden={breakdownVisible}
        >
          <span className="block font-sans text-[10px] uppercase tracking-[.28em] text-ink-muted">Estimated price</span>
          <span className="mt-1 block text-[32px] leading-none text-ink">{formatSGD(r.total_price)}</span>
        </div>
      )}
    </section>
  );
}

function Row({ k, v }: { k: string; v: number }) {
  return (
    <div className="flex justify-between gap-3 py-1">
      <dt>{k}</dt>
      <dd className="whitespace-nowrap">{formatSGD(v)}</dd>
    </div>
  );
}
