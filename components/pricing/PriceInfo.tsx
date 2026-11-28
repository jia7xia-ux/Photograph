import { formatSGD } from "@/lib/pricing/calculate-price";
import { settingLines, type SiteSettings } from "@/lib/settings";
import type { PublicPricing } from "@/types";

const PEOPLE_ZH: Record<number, string> = { 2: "双人", 3: "三人", 4: "四人" };
const money = (n: number) => formatSGD(n).replace("S$", "$");

/** The short price list at the top of /pricing. All numbers come from the database. */
export function PriceInfo({ pricing, settings }: { pricing: PublicPricing; settings: SiteSettings }) {
  const c = pricing.config;
  const base = c.baseHourlyRate + c.peopleSurcharge[1];
  const people = ([2, 3, 4] as const).filter((n) => c.peopleSurcharge[n] > 0);
  const equipment = settingLines(settings.equipment_description);
  const rules = settingLines(settings.booking_rules);

  return (
    <>
      <div className="formula mx-auto max-w-[720px]">
        <p className="f1">
          总费用 = <span className="serif text-[1.1em]">{money(base)}/h</span> × 时长 + 附加费
        </p>
        <p className="f2">预付定金 {money(c.depositAmount)}，拍完结算补差价</p>
      </div>

      <div className="mx-auto mt-14 grid max-w-[880px] gap-[clamp(28px,5vw,72px)] sm:grid-cols-2">
        <div>
          <h2 className="ih">基础收费</h2>
          <ul className="plist">
            <li>
              <b>{money(base)}/h</b>
              <span>
                单人基础价<small>{c.minimumDuration}h 起</small>
              </span>
            </li>
            {people.map((n) => (
              <li key={n}>
                <b>+{money(c.peopleSurcharge[n])}/h</b>
                <span>{PEOPLE_ZH[n]}拍摄加收</span>
              </li>
            ))}
          </ul>

          <h2 className="ih mt-9">附加费用</h2>
          <ul className="plist">
            {c.indoorSurcharge > 0 && (
              <li>
                <b>+{money(c.indoorSurcharge)}/h</b>
                <span>室内</span>
              </li>
            )}
            {c.outdoorSurcharge > 0 && (
              <li>
                <b>+{money(c.outdoorSurcharge)}/h</b>
                <span>室外</span>
              </li>
            )}
            {pricing.props.map((p) => (
              <li key={p.id}>
                <b>{money(p.price)}</b>
                <span>{p.nameZh || p.name}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          {equipment.length > 0 && (
            <>
              <h2 className="ih">拍摄设备</h2>
              <ul className="dots">
                {equipment.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </>
          )}
          {rules.length > 0 && (
            <>
              <h2 className={`ih ${equipment.length ? "mt-9" : ""}`}>预约须知</h2>
              <ul className="dots">
                {rules.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </>
          )}
          {(settings.nus_benefit || settings.ntu_benefit) && (
            <>
              <h2 className="ih mt-9">学生福利</h2>
              <ul className="dots">
                {settings.nus_benefit && <li>NUS：{settings.nus_benefit}</li>}
                {settings.ntu_benefit && <li>NTU：{settings.ntu_benefit}</li>}
              </ul>
            </>
          )}
          {settings.props_description && <p className="mt-6 whitespace-pre-line text-sm text-ink-muted">{settings.props_description}</p>}
        </div>
      </div>
    </>
  );
}
