import Decimal from "decimal.js";

// Moteur de calcul financier : indépendant de l'interface et de la base de données.
// Conventions : marges et remises sont des fractions (0.2 = 20 %), la TVA est en pourcentage (20 = 20 %).
// Arrondi monétaire à 2 décimales, demi supérieur. La TVA est calculée sur la base HT cumulée de chaque taux.

export const COST_CATEGORIES = {
  material: "Matériel",
  labor: "Main-d'œuvre",
  studies: "Études",
  connection: "Raccordement",
  transport: "Transport",
  equipment_rental: "Location d'engins",
  subcontracting: "Sous-traitance",
  admin: "Frais administratifs",
  other: "Autres dépenses",
} as const;

export type CostCategory = keyof typeof COST_CATEGORIES;
export type MarginMode = "markup" | "margin"; // markup : marge sur coût ; margin : taux de marque sur prix de vente

export type LineInput = {
  category: CostCategory;
  label: string;
  quantity: number;
  unitCost: number;
  marginRate?: number | null;
  discountRate?: number;
  vatRate: number;
};

export type EngineInput = {
  mode: MarginMode;
  defaultMarginRate: number;
  categoryMarginRates?: Partial<Record<CostCategory, number>>;
  lines: LineInput[];
};

export type LineResult = {
  cost: number;
  marginRate: number;
  unitSale: number;
  saleBeforeDiscount: number;
  discount: number;
  saleHt: number;
};

export type QuoteTotals = {
  costByCategory: Record<string, number>;
  totalCost: number;
  totalBeforeDiscount: number;
  totalDiscount: number;
  totalHt: number;
  vatByRate: { rate: number; base: number; vat: number }[];
  totalVat: number;
  totalTtc: number;
  marginAmount: number;
  marginOnCostRate: number;
  markRate: number;
};

export class EngineError extends Error {}

const r2 = (d: Decimal) => d.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
const n = (d: Decimal) => d.toNumber();

function checkLine(l: LineInput, mode: MarginMode, rate: number, index: number) {
  const where = `Ligne ${index + 1}`;
  if (!Number.isFinite(l.quantity) || l.quantity < 0) throw new EngineError(`${where} : quantité invalide`);
  if (!Number.isFinite(l.unitCost) || l.unitCost < 0) throw new EngineError(`${where} : coût unitaire invalide`);
  if (!Number.isFinite(l.vatRate) || l.vatRate < 0 || l.vatRate > 100) throw new EngineError(`${where} : taux de TVA invalide`);
  const discount = l.discountRate ?? 0;
  if (discount < 0 || discount > 1) throw new EngineError(`${where} : remise invalide`);
  if (!Number.isFinite(rate) || rate < 0) throw new EngineError(`${where} : marge invalide`);
  if (mode === "margin" && rate >= 1) throw new EngineError(`${where} : le taux de marque doit être inférieur à 100 %`);
}

export function computeLine(l: LineInput, mode: MarginMode, rate: number, index = 0): LineResult {
  checkLine(l, mode, rate, index);
  const cost = r2(new Decimal(l.quantity).times(l.unitCost));
  const price = mode === "markup" ? cost.times(new Decimal(1).plus(rate)) : cost.div(new Decimal(1).minus(rate));
  const before = r2(price);
  const discount = r2(before.times(l.discountRate ?? 0));
  const saleHt = before.minus(discount);
  const unitSale = l.quantity > 0 ? before.div(l.quantity).toDecimalPlaces(4, Decimal.ROUND_HALF_UP) : new Decimal(0);
  return {
    cost: n(cost),
    marginRate: rate,
    unitSale: n(unitSale),
    saleBeforeDiscount: n(before),
    discount: n(discount),
    saleHt: n(saleHt),
  };
}

export function computeQuote(input: EngineInput): { lines: LineResult[]; totals: QuoteTotals } {
  const lines = input.lines.map((l, i) => {
    const rate = l.marginRate ?? input.categoryMarginRates?.[l.category] ?? input.defaultMarginRate;
    return computeLine(l, input.mode, rate, i);
  });

  const sum = (f: (r: LineResult, l: LineInput) => number) =>
    lines.reduce((acc, r, i) => acc.plus(f(r, input.lines[i])), new Decimal(0));

  const costByCategory: Record<string, number> = {};
  input.lines.forEach((l, i) => {
    costByCategory[l.category] = n(new Decimal(costByCategory[l.category] ?? 0).plus(lines[i].cost));
  });

  const bases = new Map<number, Decimal>();
  input.lines.forEach((l, i) => {
    bases.set(l.vatRate, (bases.get(l.vatRate) ?? new Decimal(0)).plus(lines[i].saleHt));
  });
  const vatByRate = [...bases]
    .sort(([a], [b]) => a - b)
    .map(([rate, base]) => ({ rate, base: n(base), vat: n(r2(base.times(rate).div(100))) }));

  const totalCost = sum((r) => r.cost);
  const totalHt = sum((r) => r.saleHt);
  const totalVat = vatByRate.reduce((a, v) => a.plus(v.vat), new Decimal(0));
  const margin = totalHt.minus(totalCost);

  return {
    lines,
    totals: {
      costByCategory,
      totalCost: n(totalCost),
      totalBeforeDiscount: n(sum((r) => r.saleBeforeDiscount)),
      totalDiscount: n(sum((r) => r.discount)),
      totalHt: n(totalHt),
      vatByRate,
      totalVat: n(totalVat),
      totalTtc: n(totalHt.plus(totalVat)),
      marginAmount: n(margin),
      marginOnCostRate: totalCost.isZero() ? 0 : n(margin.div(totalCost)),
      markRate: totalHt.isZero() ? 0 : n(margin.div(totalHt)),
    },
  };
}
