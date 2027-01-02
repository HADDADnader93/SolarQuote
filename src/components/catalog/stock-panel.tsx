"use client";

import { useActionState } from "react";
import { adjustStock } from "@/server/actions/products";
import type { FormState } from "@/server/actions/helpers";
import { Input, SubmitButton } from "@/components/ui/primitives";
import { StockBadge } from "./stock-badge";

type Move = { id: string; delta: number; reason: string; note: string | null; at: string; quote: string | null };
const REASON: Record<string, string> = { quote_accepted: "Devis accepté", manual: "Ajustement", initial: "Stock initial" };

export function StockPanel({ productId, unit, qty, alertQty, canAdjust, moves }: { productId: string; unit: string; qty: number; alertQty: number; canAdjust: boolean; moves: Move[] }) {
  const [state, action] = useActionState<FormState, FormData>(adjustStock.bind(null, productId), {});
  return (
    <section className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Stock</h2>
        <StockBadge p={{ track_stock: true, stock_qty: qty, stock_alert_qty: alertQty }} />
      </div>
      <p className="text-sm text-gray-600">Disponible : <strong>{Number(qty.toFixed(3))} {unit}</strong>{alertQty > 0 && <> · seuil d&apos;alerte {alertQty}</>}</p>
      {qty < 0 && <p role="alert" className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800">Le stock est négatif : du matériel vendu n&apos;est pas encore en stock.</p>}
      {canAdjust && (
        <form action={action} className="grid gap-3 sm:grid-cols-[10rem_1fr_auto] sm:items-end">
          <Input label={`Quantité (+ entrée / − sortie)`} name="delta" type="number" step="0.001" required defaultValue={state.values?.delta} />
          <Input label="Note (réception, inventaire…)" name="note" maxLength={200} defaultValue={state.values?.note} />
          <SubmitButton>Ajuster</SubmitButton>
          {state.error && <p role="alert" className="text-sm text-red-700 sm:col-span-3">{state.error}</p>}
          {state.message && <p role="status" className="text-sm text-green-700 sm:col-span-3">{state.message}</p>}
        </form>
      )}
      {moves.length > 0 && (
        <ul className="divide-y divide-line text-sm">
          {moves.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 py-2">
              <span>
                {REASON[m.reason] ?? m.reason}{m.quote && ` · ${m.quote}`}{m.note && <span className="text-gray-500"> — {m.note}</span>}
                <span className="block text-xs text-gray-400">{new Date(m.at).toLocaleString("fr-FR")}</span>
              </span>
              <span className={m.delta < 0 ? "font-medium text-rose-600" : "font-medium text-emerald-600"}>{m.delta > 0 ? "+" : ""}{Number(m.delta.toFixed(3))}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
