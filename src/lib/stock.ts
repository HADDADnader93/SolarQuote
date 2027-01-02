export type StockProduct = { id: string; name: string; unit?: string; track_stock: boolean; stock_qty: number; stock_alert_qty: number };
export type StockNeed = { product_id?: string | null; quantity: number };
export type StockWarning = { productId: string; name: string; unit: string; needed: number; available: number; remaining: number; kind: "missing" | "low" };

// Besoin cumulé par produit suivi ; l'avertissement n'est jamais bloquant.
export function stockWarnings(needs: StockNeed[], products: StockProduct[]): StockWarning[] {
  const totals = new Map<string, number>();
  for (const n of needs) {
    if (!n.product_id) continue;
    totals.set(n.product_id, (totals.get(n.product_id) ?? 0) + (Number(n.quantity) || 0));
  }
  const out: StockWarning[] = [];
  for (const [id, needed] of totals) {
    const p = products.find((x) => x.id === id);
    if (!p || !p.track_stock || needed <= 0) continue;
    const remaining = p.stock_qty - needed;
    const kind = remaining < 0 ? "missing" : p.stock_alert_qty > 0 && remaining <= p.stock_alert_qty ? "low" : null;
    if (kind) out.push({ productId: id, name: p.name, unit: p.unit ?? "", needed, available: p.stock_qty, remaining, kind });
  }
  return out.sort((a, b) => a.remaining - b.remaining);
}

const n = (v: number) => Number(v.toFixed(3)).toString();

export function warningText(w: StockWarning): string {
  return w.kind === "missing"
    ? `${w.name} : il manque ${n(-w.remaining)} ${w.unit} (besoin ${n(w.needed)}, en stock ${n(w.available)}).`
    : `${w.name} : stock restant ${n(w.remaining)} ${w.unit}, sous le seuil d'alerte.`;
}

// Produit déjà en rupture ou sous son seuil (vue catalogue / tableau de bord).
export function stockState(p: { track_stock: boolean; stock_qty: number; stock_alert_qty: number }): "ok" | "low" | "out" | null {
  if (!p.track_stock) return null;
  if (p.stock_qty <= 0) return "out";
  return p.stock_alert_qty > 0 && p.stock_qty <= p.stock_alert_qty ? "low" : "ok";
}
