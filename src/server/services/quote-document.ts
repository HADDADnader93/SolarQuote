import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { QuoteTotals } from "@/lib/quote/engine";

export type QuoteDocument = {
  quote: { id: string; reference: string; status: string; current_version: number; valid_until: string | null; currency: string; created_at: string; organization_id: string; project_id: string; customer_id: string; customer_response_at?: string | null; customer_response_comment?: string | null };
  version: { id: string; version: number; is_locked: boolean; created_at: string; notes: string | null; snapshot: Record<string, any>; totals: QuoteTotals & Record<string, unknown> }; // eslint-disable-line @typescript-eslint/no-explicit-any
  items: { product_id?: string | null; label: string; quantity: number; unit: string; unit_sale_ht: number; discount_rate: number; vat_rate: number; line_total_ht: number; cost_category: string; unit_cost_ht: number; margin_rate: number | null; product_snapshot: Record<string, unknown> }[];
};

// Chargement via le client de l'utilisateur : la RLS garantit l'isolation entre entreprises.
export async function loadQuoteDocument(supabase: SupabaseClient, quoteId: string, versionNumber?: number): Promise<QuoteDocument | null> {
  const { data: quote } = await supabase.from("quotes").select("*").eq("id", quoteId).maybeSingle();
  if (!quote) return null;
  const { data: version } = await supabase
    .from("quote_versions")
    .select("*")
    .eq("quote_id", quoteId)
    .eq("version", versionNumber ?? quote.current_version)
    .maybeSingle();
  if (!version) return null;
  const { data: items } = await supabase.from("quote_items").select("*").eq("quote_version_id", version.id).order("position");
  return {
    quote,
    version,
    items: (items ?? []).map((i) => ({
      ...i,
      quantity: Number(i.quantity), unit_sale_ht: Number(i.unit_sale_ht), discount_rate: Number(i.discount_rate),
      vat_rate: Number(i.vat_rate), line_total_ht: Number(i.line_total_ht), unit_cost_ht: Number(i.unit_cost_ht),
      margin_rate: i.margin_rate == null ? null : Number(i.margin_rate),
    })),
  };
}
