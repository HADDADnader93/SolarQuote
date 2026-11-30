import { describe, expect, it } from "vitest";
import { computeKwc, validateSizing } from "./sizing";

describe("sizing", () => {
  it("calcule la puissance crête", () => {
    expect(computeKwc(20, 450)).toBe(9);
    expect(computeKwc(undefined, 450)).toBeUndefined();
  });

  it("signale une puissance saisie incohérente", () => {
    const r = validateSizing({ panel_count: 20, panel_unit_power_wc: 450, total_kwc: 12 });
    expect(r.errors).toHaveLength(1);
  });

  it("exige un stockage pour une installation avec batteries", () => {
    expect(validateSizing({ total_kwc: 9 }, "battery").errors).toHaveLength(1);
    expect(validateSizing({ total_kwc: 9, storage_power_kw: 5 }, "battery").errors).toHaveLength(0);
  });

  it("avertit si les onduleurs sont mal dimensionnés", () => {
    const r = validateSizing({ total_kwc: 10, inverter_power_kw: 3, inverter_count: 1 });
    expect(r.warnings).toHaveLength(1);
  });
});
