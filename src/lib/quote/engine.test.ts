import { describe, expect, it } from "vitest";
import { computeQuote, EngineError, type LineInput } from "./engine";

const line = (category: LineInput["category"], unitCost: number, extra: Partial<LineInput> = {}): LineInput => ({
  category,
  label: category,
  quantity: 1,
  unitCost,
  vatRate: 20,
  ...extra,
});

describe("moteur de calcul", () => {
  it("reproduit l'exemple fictif : coût 19 000 € + 20 % de marge → 22 800 € HT, 27 360 € TTC", () => {
    const { totals } = computeQuote({
      mode: "markup",
      defaultMarginRate: 0.2,
      lines: [line("material", 12600), line("labor", 2400), line("studies", 500), line("connection", 2500), line("other", 1000)],
    });
    expect(totals.totalCost).toBe(19000);
    expect(totals.totalHt).toBe(22800);
    expect(totals.totalVat).toBe(4560);
    expect(totals.totalTtc).toBe(27360);
    expect(totals.marginAmount).toBe(3800);
  });

  it("applique le taux de marque sur prix de vente", () => {
    const { totals } = computeQuote({ mode: "margin", defaultMarginRate: 0.2, lines: [line("material", 800)] });
    expect(totals.totalHt).toBe(1000);
    expect(totals.markRate).toBeCloseTo(0.2);
    expect(totals.marginOnCostRate).toBeCloseTo(0.25);
  });

  it("priorise la marge de la ligne, puis celle de la catégorie, puis la marge par défaut", () => {
    const { lines } = computeQuote({
      mode: "markup",
      defaultMarginRate: 0.1,
      categoryMarginRates: { labor: 0.3 },
      lines: [line("material", 100), line("labor", 100), line("labor", 100, { marginRate: 0.5 })],
    });
    expect(lines.map((l) => l.saleHt)).toEqual([110, 130, 150]);
  });

  it("applique les remises et ventile la TVA par taux", () => {
    const { totals } = computeQuote({
      mode: "markup",
      defaultMarginRate: 0,
      lines: [line("material", 1000, { discountRate: 0.1, vatRate: 20 }), line("labor", 500, { vatRate: 5.5 })],
    });
    expect(totals.totalHt).toBe(1400);
    expect(totals.vatByRate).toEqual([
      { rate: 5.5, base: 500, vat: 27.5 },
      { rate: 20, base: 900, vat: 180 },
    ]);
    expect(totals.totalTtc).toBe(1607.5);
  });

  it("évite les erreurs de virgule flottante", () => {
    const { totals } = computeQuote({ mode: "markup", defaultMarginRate: 0, lines: [line("material", 0.1, { quantity: 3 })] });
    expect(totals.totalCost).toBe(0.3);
  });

  it("rejette les données invalides", () => {
    expect(() => computeQuote({ mode: "margin", defaultMarginRate: 1, lines: [line("material", 10)] })).toThrow(EngineError);
    expect(() => computeQuote({ mode: "markup", defaultMarginRate: 0, lines: [line("material", -1)] })).toThrow(EngineError);
    expect(() => computeQuote({ mode: "markup", defaultMarginRate: 0, lines: [line("material", 1, { vatRate: 120 })] })).toThrow(EngineError);
  });
});
