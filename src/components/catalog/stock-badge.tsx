import { stockState } from "@/lib/stock";

export function StockBadge({ p }: { p: { track_stock: boolean; stock_qty: number; stock_alert_qty: number } }) {
  const s = stockState(p);
  if (!s) return <span className="text-gray-400">—</span>;
  const tone = s === "out" ? "bg-rose-100 text-rose-700" : s === "low" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-700";
  const label = s === "out" ? (p.stock_qty < 0 ? "Négatif" : "Rupture") : s === "low" ? "Stock bas" : "En stock";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`}>
      {Number(p.stock_qty.toFixed(3))} · {label}
    </span>
  );
}
