/**
 * JDG planning estimate: skala vs liniowy vs ryczałt for one calendar year.
 * Annualised, equal monthly revenue/costs. Not a tax return or individual advice.
 * All rates come from year-versioned parameters in ./taxParams.
 */
import { CURRENT_TAX_PARAMS, type TaxParams } from "./taxParams";

export type Regime = "skala" | "liniowy" | "ryczalt";
export type ZusMode = "start" | "preferential" | "full";

export interface TaxInputs {
  monthlyRevenue: number;
  monthlyCosts: number;
  ryczaltRate: number;
  zusMode: ZusMode;
  chorobowe: boolean;
  months: number;
  startMonth?: number;
  additionalDeduction: number;
}

export interface TaxResult {
  regime: Regime;
  annualRevenue: number;
  annualCosts: number;
  social: number;
  health: number;
  pit: number;
  /** Social + health + PIT. */
  burden: number;
  net: number;
  monthlyNet: number;
  activeMonths: number;
}

const nonNegative = (x: number) => Math.max(0, Number.isFinite(x) ? x : 0);
const round = (x: number) => Math.round(x * 100) / 100;

/** Number of months actually simulated (start month + duration, capped at December). */
export function activeMonthsOf(input: Pick<TaxInputs, "months" | "startMonth">): number {
  const months = Math.min(12, Math.max(1, Math.round(Number.isFinite(input.months) ? input.months : 12)));
  const startMonth = Math.min(12, Math.max(1, Math.round(nonNegative(input.startMonth ?? 1))));
  return Math.min(months, 13 - startMonth);
}

export function calculateTax(input: TaxInputs, params: TaxParams = CURRENT_TAX_PARAMS): TaxResult[] {
  const { social: S, health: H, pit: P } = params;
  const startMonth = Math.min(12, Math.max(1, Math.round(nonNegative(input.startMonth ?? 1))));
  const activeMonths = activeMonthsOf(input);
  const monthlyRevenue = nonNegative(input.monthlyRevenue);
  const monthlyCosts = nonNegative(input.monthlyCosts);
  const revenue = monthlyRevenue * activeMonths;
  const costs = monthlyCosts * activeMonths;

  // Simplified: start-up relief covers the first six simulated months, then preferential ZUS applies.
  const modes: ZusMode[] = Array.from({ length: activeMonths }, (_, i) =>
    input.zusMode === "start" && i >= 6 ? "preferential" : input.zusMode,
  );
  const monthlySocial = (mode: ZusMode) => {
    if (mode === "start") return 0;
    const z = S[mode];
    return z.base + (input.chorobowe ? z.sickness : 0);
  };
  const social = round(modes.reduce((sum, m) => sum + monthlySocial(m), 0));
  // Fundusz Pracy is part of full ZUS but is not deductible from ryczałt revenue.
  const fundPracy = round(modes.filter((m) => m === "full").length * S.full.fundPracy);
  const deductibleSocialRyczalt = round(social - fundPracy);

  const profit = nonNegative(revenue - costs - social);
  const additional = nonNegative(input.additionalDeduction);
  const monthlyProfits = modes.map((m) => nonNegative(monthlyRevenue - monthlyCosts - monthlySocial(m)));
  // Estimated by individual month; actual ZUS payments use the previous month's income.
  const healthFor = (rate: number) =>
    round(
      monthlyProfits.reduce(
        (sum, p, i) => sum + Math.max(startMonth + i === 1 ? H.minJanuary : H.minFebToDec, p * rate),
        0,
      ),
    );
  const healthSkala = healthFor(H.rateSkala);
  const healthLiniowy = healthFor(H.rateLiniowy);

  const ryczaltThresholdRevenue = nonNegative(revenue - deductibleSocialRyczalt);
  const [lowThreshold, highThreshold] = H.ryczalt.thresholds;
  const ryczaltBand =
    ryczaltThresholdRevenue <= lowThreshold ? H.ryczalt.low : ryczaltThresholdRevenue <= highThreshold ? H.ryczalt.mid : H.ryczalt.high;
  const healthRyczalt = round(ryczaltBand * activeMonths);

  const scaleBase = nonNegative(profit - additional);
  const pitSkala = round(
    Math.max(0, Math.min(scaleBase, P.scaleThreshold) * P.scaleLowRate - P.taxReducingAmount) +
      Math.max(0, scaleBase - P.scaleThreshold) * P.scaleHighRate,
  );
  const linearBase = nonNegative(profit - additional - Math.min(healthLiniowy, H.liniowyDeductionLimit));
  const pitLiniowy = round(linearBase * P.linearRate);
  const rate = Math.min(P.ryczaltMaxRate, Math.max(0, Number.isFinite(input.ryczaltRate) ? input.ryczaltRate : 0.12));
  const ryczaltBase = nonNegative(revenue - deductibleSocialRyczalt - healthRyczalt * 0.5 - additional);
  const pitRyczalt = round(ryczaltBase * rate);

  return (
    [
      { regime: "skala", health: healthSkala, pit: pitSkala },
      { regime: "liniowy", health: healthLiniowy, pit: pitLiniowy },
      { regime: "ryczalt", health: healthRyczalt, pit: pitRyczalt },
    ] as const
  ).map((item) => {
    const burden = round(social + item.health + item.pit);
    const net = round(revenue - costs - burden);
    return {
      regime: item.regime,
      annualRevenue: round(revenue),
      annualCosts: round(costs),
      social,
      health: item.health,
      pit: item.pit,
      burden,
      net,
      monthlyNet: round(net / activeMonths),
      activeMonths,
    };
  });
}
