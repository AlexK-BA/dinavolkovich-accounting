/**
 * Year-versioned tax and contribution parameters for JDG / sp. z o.o. estimates.
 *
 * Every value carries the source it was verified against. Values marked
 * `preliminary` are not yet officially announced and are shown with a warning
 * in the UI. Update this file every December/January (see README).
 */

export interface SourceRef {
  label: string;
  url: string;
}

export interface TaxParams {
  year: number;
  /** Date the parameters were last checked against sources (YYYY-MM-DD). */
  verifiedAt: string;
  minWage: number;
  forecastAverageWage: number;
  social: {
    /** Monthly social contributions incl. Fundusz Pracy/FS, without voluntary sickness insurance. */
    full: { base: number; sickness: number; fundPracy: number };
    /** Preferential ZUS (30% of minimum wage), no Fundusz Pracy. */
    preferential: { base: number; sickness: number };
  };
  health: {
    /** Minimum monthly health contribution for skala / liniowy. January belongs to the previous contribution year. */
    minJanuary: number;
    minFebToDec: number;
    rateSkala: number;
    rateLiniowy: number;
    /** Monthly ryczałt health contribution by annual revenue band. */
    ryczalt: { low: number; mid: number; high: number; thresholds: [number, number]; preliminary: boolean };
    /** Annual cap for deducting health contributions on liniowy. */
    liniowyDeductionLimit: number;
    liniowyDeductionLimitPreliminary: boolean;
  };
  pit: {
    scaleThreshold: number;
    scaleLowRate: number;
    scaleHighRate: number;
    taxReducingAmount: number;
    linearRate: number;
    ryczaltMaxRate: number;
  };
  vat: { exemptionLimit: number };
  sources: SourceRef[];
  /** Short notes on what is still preliminary, in Polish (shown in UI/PDF). */
  pendingNotes: string[];
}

export const TAX_PARAMS_2027: TaxParams = {
  year: 2027,
  verifiedAt: "2026-12-02",
  minWage: 4950,
  forecastAverageWage: 10033,
  social: {
    // Base 60% × 10 033 = 6 019,80 zł: emerytalne 1 175,06 + rentowe 481,58 + wypadkowe 100,53 + FP 147,49 = 1 904,66 zł
    full: { base: 1904.66, sickness: 147.49, fundPracy: 147.49 },
    // Base 30% × 4 950 = 1 485 zł: emerytalne 289,87 + rentowe 118,80 + wypadkowe 24,80 = 433,47 zł; chorobowe 36,38 zł
    preferential: { base: 433.47, sickness: 36.38 },
  },
  health: {
    minJanuary: 432.54, // contribution year Feb 2026 – Jan 2027: 9% × 4 806 zł
    minFebToDec: 445.5, // 9% × 4 950 zł
    rateSkala: 0.09,
    rateLiniowy: 0.049,
    // PRELIMINARY: 2027 ryczałt amounts depend on GUS Q4 2026 average wage (published ~late January 2027).
    // Until then the 2026 amounts are used.
    ryczalt: { low: 498.35, mid: 830.58, high: 1495.04, thresholds: [60000, 300000], preliminary: true },
    // PRELIMINARY: MF announces the 2027 limit by obwieszczenie (usually mid-December). 2026 limit used until then.
    liniowyDeductionLimit: 14100,
    liniowyDeductionLimitPreliminary: true,
  },
  pit: {
    // The 2027 reform (12% / 24% / 32%) was vetoed on 27.11.2026 – the 2026 scale stays in force.
    scaleThreshold: 120000,
    scaleLowRate: 0.12,
    scaleHighRate: 0.32,
    taxReducingAmount: 3600,
    linearRate: 0.19,
    ryczaltMaxRate: 0.17,
  },
  vat: { exemptionLimit: 240000 },
  sources: [
    { label: "Minimalne wynagrodzenie 2027 – Dz.U. 2026 poz. 1213", url: "https://www.pit.pl/?p=57427" },
    { label: "Prognozowane przeciętne wynagrodzenie 2027 – M.P. 2026 poz. 1098", url: "https://norman.finance/pl/blog/skladki-zus" },
    { label: "ZUS – wysokość składek na ubezpieczenia społeczne", url: "https://www.zus.pl/baza-wiedzy/skladki-wskazniki-odsetki/skladki/wysokosc-skladek-na-ubezpieczenia-spoleczne" },
    { label: "ZUS – składka zdrowotna przedsiębiorców", url: "https://www.zus.pl/firmy/przedsiebiorco-przeczytaj-wazne/kalkulator-skladki-zdrowotnej" },
    { label: "Weto nowelizacji PIT na 2027 r. (skala bez zmian)", url: "https://skutecznyksiegowy.pl/podatki/skala-podatkowa-pit-2027/" },
    { label: "Limit zwolnienia z VAT 240 000 zł", url: "https://poradnikprzedsiebiorcy.pl/-limit-zwolnienia-z-vat-2026" },
  ],
  pendingNotes: [
    "Składka zdrowotna na ryczałcie 2027 zależy od przeciętnego wynagrodzenia za IV kw. 2026 r. (GUS, koniec stycznia 2027). Do tego czasu przyjęto kwoty z 2026 r.",
    "Limit odliczenia składki zdrowotnej na podatku liniowym w 2027 r. ogłosi Minister Finansów. Do tego czasu przyjęto 14 100 zł (2026).",
  ],
};

export const CURRENT_TAX_PARAMS = TAX_PARAMS_2027;
