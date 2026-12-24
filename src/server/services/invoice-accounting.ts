import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { COST_CATEGORIES } from "@/lib/quote/engine";

export type Accounting = {
  costs: { label: string; amount: number }[];
  totalCost: number;
  totalHt: number;
  totalVat: number;
  totalTtc: number;
  margin: number;
  marginRate: number | null;
  vatByRate: { rate: number; base: number; vat: number }[];
};

// Synthèse interne (achats, marge, TVA) tirée des totaux figés de la version de devis facturée.
export async function loadAccounting(supabase: SupabaseClient, quoteId: string, version: number): Promise<Accounting | null> {
  const { data } = await supabase.from("quote_versions").select("totals").eq("quote_id", quoteId).eq("version", version).maybeSingle();
  const t = data?.totals as Record<string, any> | undefined; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!t) return null;
  const costs = Object.entries((t.costByCategory ?? {}) as Record<string, number>)
    .filter(([, v]) => Number(v) !== 0)
    .map(([k, v]) => ({ label: COST_CATEGORIES[k as keyof typeof COST_CATEGORIES] ?? k, amount: Number(v) }));
  const totalHt = Number(t.totalHt ?? 0);
  const totalCost = Number(t.totalCost ?? 0);
  const margin = Math.round((totalHt - totalCost) * 100) / 100;
  return {
    costs, totalCost, totalHt, totalVat: Number(t.totalVat ?? 0), totalTtc: Number(t.totalTtc ?? 0),
    margin, marginRate: totalHt > 0 ? (margin / totalHt) * 100 : null, vatByRate: t.vatByRate ?? [],
  };
}
