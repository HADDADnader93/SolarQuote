import { computeQuote, EngineError, type CostCategory, type MarginMode } from "./engine";
import type { ConnectionSource } from "./connection";
import type { SaveQuoteInput } from "./schema";

// État de l'éditeur : les pourcentages sont saisis en % (20 = 20 %) et convertis en fractions à l'envoi.
export type LineForm = {
  category: CostCategory;
  label: string;
  quantity?: number;
  unit: string;
  unit_cost_ht?: number;
  margin_pct?: number;
  discount_pct?: number;
  vat_rate?: number;
  product_id?: string;
};

export type ConnectionRowForm = {
  key: string;
  label: string;
  amount?: number;
  vat_rate?: number;
  source: ConnectionSource;
  notes?: string;
};

export type QuoteFormValues = {
  valid_until: string;
  currency: "EUR" | "TND";
  notes?: string;
  mode: MarginMode;
  default_margin_pct?: number;
  default_vat?: number;
  category_margin_pct: Partial<Record<CostCategory, number | undefined>>;
  lines: LineForm[];
  connection: ConnectionRowForm[];
};

const pct = (v?: number) => (v === undefined ? undefined : v / 100);

export function buildLines(v: QuoteFormValues) {
  const errors: string[] = [];
  const lines: SaveQuoteInput["lines"] = [];

  v.lines.forEach((l, i) => {
    const vat = l.vat_rate ?? v.default_vat;
    if (l.quantity === undefined || l.unit_cost_ht === undefined) return errors.push(`Ligne ${i + 1} : quantité et coût requis`);
    if (!l.label.trim()) return errors.push(`Ligne ${i + 1} : libellé requis`);
    if (vat === undefined) return errors.push(`Ligne ${i + 1} : taux de TVA requis`);
    lines.push({
      category: l.category,
      label: l.label.trim(),
      quantity: l.quantity,
      unit: l.unit || "unité",
      unit_cost_ht: l.unit_cost_ht,
      margin_rate: pct(l.margin_pct) ?? null,
      discount_rate: pct(l.discount_pct) ?? 0,
      vat_rate: vat,
      product_id: l.product_id,
    });
  });

  v.connection.forEach((c) => {
    if (c.amount === undefined) return; // poste non utilisé
    const vat = c.vat_rate ?? v.default_vat;
    if (vat === undefined) return errors.push(`Raccordement « ${c.label} » : taux de TVA requis`);
    lines.push({
      category: "connection",
      label: c.label,
      quantity: 1,
      unit: "forfait",
      unit_cost_ht: c.amount,
      margin_rate: null,
      discount_rate: 0,
      vat_rate: vat,
      connection_key: c.key,
      connection_source: c.source,
      connection_notes: c.notes || undefined,
    });
  });
  return { lines, errors };
}

export function toPayload(v: QuoteFormValues, ids: { quoteId?: string; projectId: string; newVersion: boolean }) {
  const { lines, errors } = buildLines(v);
  const categoryRates: Record<string, number> = {};
  Object.entries(v.category_margin_pct).forEach(([k, val]) => {
    if (val !== undefined) categoryRates[k] = val / 100;
  });
  return {
    errors,
    payload: {
      quote_id: ids.quoteId,
      project_id: ids.projectId,
      valid_until: v.valid_until,
      notes: v.notes || undefined,
      currency: v.currency,
      mode: v.mode,
      default_margin_rate: (v.default_margin_pct ?? 0) / 100,
      category_margin_rates: categoryRates,
      lines,
      form: v,
      new_version: ids.newVersion,
    },
  };
}

// Calcul en direct pour le récapitulatif : ignore les lignes incomplètes.
export function liveSummary(v: QuoteFormValues) {
  const { payload, errors } = toPayload(v, { projectId: "", newVersion: false });
  try {
    const result = computeQuote({
      mode: payload.mode,
      defaultMarginRate: payload.default_margin_rate,
      categoryMarginRates: payload.category_margin_rates,
      lines: payload.lines.map((l) => ({
        category: l.category, label: l.label, quantity: l.quantity, unitCost: l.unit_cost_ht,
        marginRate: l.margin_rate, discountRate: l.discount_rate, vatRate: l.vat_rate,
      })),
    });
    return { totals: result.totals, lines: result.lines, warnings: errors, error: undefined };
  } catch (e) {
    if (e instanceof EngineError) return { totals: undefined, lines: [], warnings: errors, error: e.message };
    throw e;
  }
}
