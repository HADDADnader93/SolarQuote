export type SiteConfig = { yieldKwhKwc: number; pricePerKwc: number; elecPriceKwh: number; m2PerKwc: number };

export type Estimate = {
  kwc: number;
  annualConsumptionKwh: number;
  annualProductionKwh: number;
  coveragePct: number;
  annualSavings: number;
  cost: number;
  paybackYears: number | null;
  limitedBy: "consommation" | "toiture";
};

export function configFromSettings(s: Record<string, unknown> | null | undefined): SiteConfig | null {
  const n = (v: unknown) => (v == null || v === "" ? NaN : Number(v));
  const c = { yieldKwhKwc: n(s?.est_yield_kwh_kwc), pricePerKwc: n(s?.est_price_per_kwc), elecPriceKwh: n(s?.est_elec_price_kwh), m2PerKwc: n(s?.est_m2_per_kwc) };
  return Object.values(c).every((v) => Number.isFinite(v) && v > 0) ? c : null;
}

// Estimation indicative : dimensionnée sur la consommation et la surface disponible, avec les hypothèses de l'entreprise.
export function estimate(input: { annualKwh?: number; monthlyBill?: number; areaM2?: number }, cfg: SiteConfig): Estimate | null {
  const annual = input.annualKwh && input.annualKwh > 0 ? input.annualKwh : input.monthlyBill && input.monthlyBill > 0 ? (input.monthlyBill * 12) / cfg.elecPriceKwh : 0;
  if (!annual) return null;
  const byConsumption = annual / cfg.yieldKwhKwc;
  const byRoof = input.areaM2 && input.areaM2 > 0 ? input.areaM2 / cfg.m2PerKwc : Infinity;
  const kwc = Math.floor(Math.min(byConsumption, byRoof) * 10) / 10;
  if (kwc <= 0) return null;
  const production = kwc * cfg.yieldKwhKwc;
  const savings = production * cfg.elecPriceKwh;
  const cost = kwc * cfg.pricePerKwc;
  return {
    kwc,
    annualConsumptionKwh: Math.round(annual),
    annualProductionKwh: Math.round(production),
    coveragePct: Math.min(100, Math.round((production / annual) * 100)),
    annualSavings: Math.round(savings),
    cost: Math.round(cost),
    paybackYears: savings > 0 ? Math.round((cost / savings) * 10) / 10 : null,
    limitedBy: byRoof < byConsumption ? "toiture" : "consommation",
  };
}
