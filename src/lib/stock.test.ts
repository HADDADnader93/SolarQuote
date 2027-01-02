import { describe, expect, it } from "vitest";
import { stockState, stockWarnings } from "./stock";

const p = (o: Partial<Parameters<typeof stockWarnings>[1][number]> = {}) => ({ id: "a", name: "Panneau", unit: "unité", track_stock: true, stock_qty: 10, stock_alert_qty: 2, ...o });

describe("stockWarnings", () => {
  it("cumule les lignes d'un même produit et signale le manque", () => {
    const w = stockWarnings([{ product_id: "a", quantity: 8 }, { product_id: "a", quantity: 5 }], [p()]);
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ kind: "missing", remaining: -3 });
  });
  it("signale un stock sous le seuil sans rupture", () => {
    expect(stockWarnings([{ product_id: "a", quantity: 8 }], [p()])[0].kind).toBe("low");
  });
  it("ignore les produits non suivis, inconnus ou suffisants", () => {
    expect(stockWarnings([{ product_id: "a", quantity: 50 }], [p({ track_stock: false })])).toEqual([]);
    expect(stockWarnings([{ product_id: "z", quantity: 1 }, { product_id: null, quantity: 1 }], [p()])).toEqual([]);
    expect(stockWarnings([{ product_id: "a", quantity: 3 }], [p()])).toEqual([]);
  });
});

describe("stockState", () => {
  it("distingue rupture, seuil et suivi désactivé", () => {
    expect(stockState({ track_stock: false, stock_qty: 0, stock_alert_qty: 0 })).toBeNull();
    expect(stockState({ track_stock: true, stock_qty: 0, stock_alert_qty: 0 })).toBe("out");
    expect(stockState({ track_stock: true, stock_qty: 2, stock_alert_qty: 2 })).toBe("low");
    expect(stockState({ track_stock: true, stock_qty: 5, stock_alert_qty: 2 })).toBe("ok");
  });
});
