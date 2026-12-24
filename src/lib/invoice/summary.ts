export type InvoiceLine = {
  label: string;
  quantity: number;
  unit: string;
  unit_sale_ht: number;
  discount_rate: number;
  vat_rate: number;
  line_total_ht: number;
};

export const INVOICE_STATUS_LABELS = { draft: "Brouillon", issued: "Émise", paid: "Payée", cancelled: "Annulée" } as const;
export type InvoiceStatus = keyof typeof INVOICE_STATUS_LABELS;

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const lineVat = (l: Pick<InvoiceLine, "line_total_ht" | "vat_rate">) => r2((l.line_total_ht * l.vat_rate) / 100);

// Net à payer = TTC + droit de timbre ; l'avance se calcule sur ce net, le reste en découle.
export function paymentSummary(i: { total_ttc: number; stamp_duty: number; advance_rate: number; financing_amount: number }) {
  const net = r2(i.total_ttc + i.stamp_duty);
  const advance = r2((net * i.advance_rate) / 100);
  return { net, advance, remaining: r2(net - advance), afterFinancing: r2(Math.max(0, net - i.financing_amount)) };
}
