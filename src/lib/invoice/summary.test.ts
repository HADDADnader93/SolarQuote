import { describe, expect, it } from "vitest";
import { lineVat, paymentSummary } from "./summary";

describe("invoice summary", () => {
  it("computes net, advance and remainder", () => {
    const s = paymentSummary({ total_ttc: 1190, stamp_duty: 1, advance_rate: 50, financing_amount: 500 });
    expect(s).toEqual({ net: 1191, advance: 595.5, remaining: 595.5, afterFinancing: 691 });
  });
  it("never goes negative after financing", () => {
    expect(paymentSummary({ total_ttc: 100, stamp_duty: 0, advance_rate: 0, financing_amount: 500 }).afterFinancing).toBe(0);
  });
  it("computes line VAT from the discounted total", () => {
    expect(lineVat({ line_total_ht: 4200, vat_rate: 19 })).toBe(798);
  });
});
