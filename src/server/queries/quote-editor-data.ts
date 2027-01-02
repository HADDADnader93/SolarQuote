import type { SupabaseClient } from "@supabase/supabase-js";
import { CONNECTION_ITEMS } from "@/lib/quote/connection";
import type { QuoteFormValues } from "@/lib/quote/form";
import { hasFeature, type PlanCode } from "@/lib/billing/plans";
import { loadOrgSettings } from "./settings";

type ConnectionType = keyof typeof CONNECTION_ITEMS;

export async function loadEditorContext(supabase: SupabaseClient, orgId: string, plan: PlanCode, connectionType: ConnectionType) {
  const [{ data: products }, { data: templates }, { settings }] = await Promise.all([
    supabase.from("products").select("id, name, brand, reference, unit, purchase_price_ht, vat_rate, track_stock, stock_qty, stock_alert_qty").order("name"),
    supabase.from("cost_templates").select("id, name, lines").eq("connection_type", connectionType).order("name"),
    loadOrgSettings(supabase, orgId),
  ]);
  const opt = (v: unknown) => (v == null ? undefined : Number(v));
  return {
    products: (products ?? []).map((p) => ({ ...p, purchase_price_ht: Number(p.purchase_price_ht), vat_rate: Number(p.vat_rate), stock_qty: Number(p.stock_qty), stock_alert_qty: Number(p.stock_alert_qty) })),
    templates: (templates ?? []) as { id: string; name: string; lines: { key: string; label: string; amount?: number; vat_rate?: number; source?: string }[] }[],
    rates: { labor: opt(settings?.labor_hourly_rate), travel: opt(settings?.travel_cost), rental: opt(settings?.rental_rate_daily) },
    advancedMargins: hasFeature(plan, "advanced_margins"),
    advancedConnection: hasFeature(plan, "advanced_connection_costs"),
    settings,
  };
}

const presetRows = (type: ConnectionType): QuoteFormValues["connection"] =>
  CONNECTION_ITEMS[type].map(([key, label]) => ({ key, label, source: "manual" as const }));

export function newQuoteDefaults(settings: Record<string, unknown> | null | undefined, type: ConnectionType): QuoteFormValues {
  const valid = new Date();
  valid.setDate(valid.getDate() + Number(settings?.quote_validity_days ?? 30));
  const rate = settings?.default_margin_rate;
  return {
    valid_until: valid.toISOString().slice(0, 10),
    currency: "EUR",
    mode: (settings?.default_margin_mode as "markup" | "margin") ?? "markup",
    default_margin_pct: rate == null ? undefined : Math.round(Number(rate) * 10000) / 100,
    category_margin_pct: {},
    lines: [],
    connection: presetRows(type),
  };
}

// Recharge l'éditeur depuis la version enregistrée ; reconstruit l'état depuis les lignes si besoin.
export async function quoteDefaults(supabase: SupabaseClient, quote: { id: string; current_version: number; valid_until: string | null; currency?: string | null }, type: ConnectionType): Promise<QuoteFormValues> {
  const { data: v } = await supabase
    .from("quote_versions")
    .select("id, snapshot, notes")
    .eq("quote_id", quote.id)
    .eq("version", quote.current_version)
    .single();
  const currency = quote.currency === "TND" ? "TND" : "EUR";
  const form = (v?.snapshot as { form?: QuoteFormValues } | null)?.form;
  if (form) return { ...form, currency, valid_until: quote.valid_until ?? form.valid_until, notes: v?.notes ?? form.notes };

  const [{ data: items }, { data: conn }] = await Promise.all([
    supabase.from("quote_items").select("*").eq("quote_version_id", v?.id).order("position"),
    supabase.from("connection_costs").select("*").eq("quote_version_id", v?.id),
  ]);
  const pricing = (v?.snapshot as { pricing?: { mode: "markup" | "margin"; default_margin_rate: number; category_margin_rates: Record<string, number> } })?.pricing;
  const connKeys = new Set((conn ?? []).map((c) => c.item_key));
  const base = presetRows(type);
  return {
    valid_until: quote.valid_until ?? "",
    currency,
    notes: v?.notes ?? undefined,
    mode: pricing?.mode ?? "markup",
    default_margin_pct: pricing ? pricing.default_margin_rate * 100 : undefined,
    category_margin_pct: Object.fromEntries(Object.entries(pricing?.category_margin_rates ?? {}).map(([k, r]) => [k, r * 100])),
    lines: (items ?? [])
      .filter((i) => i.cost_category !== "connection" || !connKeys.size)
      .map((i) => ({
        category: i.cost_category, label: i.label, quantity: Number(i.quantity), unit: i.unit, unit_cost_ht: Number(i.unit_cost_ht),
        margin_pct: i.margin_rate == null ? undefined : Number(i.margin_rate) * 100,
        discount_pct: Number(i.discount_rate) * 100 || undefined, vat_rate: Number(i.vat_rate), product_id: i.product_id ?? undefined,
      })),
    connection: [
      ...base.map((b) => {
        const c = (conn ?? []).find((x) => x.item_key === b.key);
        return c ? { ...b, label: c.label, amount: Number(c.amount_ht), vat_rate: Number(c.vat_rate), source: c.source, notes: c.notes ?? undefined } : b;
      }),
      ...(conn ?? []).filter((c) => !base.some((b) => b.key === c.item_key)).map((c) => ({
        key: c.item_key, label: c.label, amount: Number(c.amount_ht), vat_rate: Number(c.vat_rate), source: c.source, notes: c.notes ?? undefined,
      })),
    ],
  };
}
