import { describe, expect, it } from "vitest";
import { configFromSettings, estimate } from "./estimate";

const cfg = { yieldKwhKwc: 1000, pricePerKwc: 2000, elecPriceKwh: 0.2, m2PerKwc: 5 };

describe("estimate", () => {
  it("dimensionne sur la consommation", () => {
    const e = estimate({ annualKwh: 5000 }, cfg)!;
    expect(e.kwc).toBe(5);
    expect(e.cost).toBe(10000);
    expect(e.annualSavings).toBe(1000);
    expect(e.paybackYears).toBe(10);
    expect(e.limitedBy).toBe("consommation");
  });
  it("déduit la consommation de la facture mensuelle", () => {
    expect(estimate({ monthlyBill: 100 }, cfg)!.annualConsumptionKwh).toBe(6000);
  });
  it("est limité par la toiture", () => {
    const e = estimate({ annualKwh: 5000, areaM2: 10 }, cfg)!;
    expect(e.kwc).toBe(2);
    expect(e.limitedBy).toBe("toiture");
    expect(e.coveragePct).toBe(40);
  });
  it("renvoie null sans données, et la config exige toutes les hypothèses", () => {
    expect(estimate({}, cfg)).toBeNull();
    expect(configFromSettings({ est_yield_kwh_kwc: 1000 })).toBeNull();
    expect(configFromSettings({ est_yield_kwh_kwc: 1, est_price_per_kwc: 1, est_elec_price_kwh: 1, est_m2_per_kwc: 1 })).not.toBeNull();
  });
});
