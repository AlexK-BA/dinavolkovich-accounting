import { describe, expect, it } from "vitest";
import { activeMonthsOf, calculateTax, type TaxInputs } from "@/lib/taxCalculatorV2";
import { TAX_PARAMS_2027 as P } from "@/lib/taxParams";

const base: TaxInputs = {
  monthlyRevenue: 12000,
  monthlyCosts: 2000,
  ryczaltRate: 0.12,
  zusMode: "full",
  chorobowe: true,
  months: 12,
  startMonth: 1,
  additionalDeduction: 0,
};
const run = (over: Partial<TaxInputs> = {}) => {
  const [skala, liniowy, ryczalt] = calculateTax({ ...base, ...over }, P);
  return { skala, liniowy, ryczalt };
};
const r2 = (x: number) => Math.round(x * 100) / 100;

describe("2027 parameters", () => {
  it("full ZUS matches 60% of the forecast average wage (10 033 zł)", () => {
    const b = r2(P.forecastAverageWage * 0.6);
    expect(b).toBe(6019.8);
    const emerytalne = r2(b * 0.1952);
    const rentowe = r2(b * 0.08);
    const wypadkowe = r2(b * 0.0167);
    const fp = r2(b * 0.0245);
    expect(r2(emerytalne + rentowe + wypadkowe + fp)).toBe(P.social.full.base); // 1904,66
    expect(r2(b * 0.0245)).toBe(P.social.full.sickness); // 147,49
    expect(r2(P.social.full.base + P.social.full.sickness)).toBe(2052.15);
  });

  it("preferential ZUS matches 30% of the minimum wage (4 950 zł)", () => {
    const b = P.minWage * 0.3;
    expect(r2(r2(b * 0.1952) + r2(b * 0.08) + r2(b * 0.0167))).toBe(P.social.preferential.base); // 433,47
    expect(r2(P.social.preferential.base + P.social.preferential.sickness)).toBe(469.85);
  });

  it("minimum health contribution: January 432,54 zł, then 9% × 4 950 zł", () => {
    expect(P.health.minJanuary).toBe(432.54);
    expect(r2(P.minWage * 0.09)).toBe(P.health.minFebToDec);
  });
});

describe("calculateTax — reference scenario 12 000 / 2 000, full ZUS with sickness", () => {
  const { skala, liniowy, ryczalt } = run();

  it("social contributions", () => {
    expect(skala.social).toBe(24625.8);
  });
  it("skala: 9% health, 12% minus 3 600 zł", () => {
    expect(skala.health).toBe(8583.68);
    expect(skala.pit).toBe(7844.9);
    expect(skala.net).toBe(78945.62);
  });
  it("liniowy: minimum health applies, deducted from income", () => {
    expect(liniowy.health).toBe(5333.04);
    expect(liniowy.pit).toBe(17107.82);
    expect(liniowy.net).toBe(72933.34);
  });
  it("ryczałt: middle health band, FP not deductible, 50% health deducted", () => {
    expect(ryczalt.health).toBe(9966.96);
    expect(ryczalt.pit).toBe(13939.27);
    expect(ryczalt.net).toBe(71467.97);
  });
});

describe("calculateTax — thresholds and limits", () => {
  it("skala second bracket and liniowy deduction cap; ryczałt top band", () => {
    const { skala, liniowy, ryczalt } = run({ monthlyRevenue: 30000, monthlyCosts: 3000, chorobowe: false });
    expect(skala.pit).toBe(68766.11);
    expect(liniowy.health).toBe(14756.06);
    expect(liniowy.pit).toBe(54538.38); // deduction capped at 14 100 zł
    expect(ryczalt.health).toBe(17940.48);
  });

  it("preferential ZUS, 8,5% ryczałt", () => {
    const { skala, ryczalt } = run({ monthlyRevenue: 6000, monthlyCosts: 0, zusMode: "preferential", chorobowe: false, ryczaltRate: 0.085 });
    expect(skala.social).toBe(5201.64);
    expect(skala.health).toBe(6011.85);
    expect(skala.pit).toBe(4415.8);
    expect(ryczalt.health).toBe(9966.96);
    expect(ryczalt.pit).toBe(5254.26);
  });

  it("start-up relief: six months free, then preferential", () => {
    const { skala } = run({ zusMode: "start", chorobowe: false });
    expect(skala.social).toBe(2600.82);
  });

  it("zero revenue still pays minimum health; ryczałt lowest band", () => {
    const { skala, ryczalt } = run({ monthlyRevenue: 0, monthlyCosts: 0, chorobowe: false });
    expect(skala.health).toBe(5333.04);
    expect(skala.pit).toBe(0);
    expect(ryczalt.health).toBe(5980.2);
    expect(skala.net).toBeLessThan(0);
  });

  it("start month 7 with 12 months simulates 6 months", () => {
    expect(activeMonthsOf({ months: 12, startMonth: 7 })).toBe(6);
    expect(run({ startMonth: 7 }).skala.activeMonths).toBe(6);
  });

  it("burden = social + health + PIT and net = revenue − costs − burden", () => {
    for (const r of Object.values(run())) {
      expect(r.burden).toBe(r2(r.social + r.health + r.pit));
      expect(r.net).toBe(r2(r.annualRevenue - r.annualCosts - r.burden));
    }
  });
});
