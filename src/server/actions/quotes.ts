"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { saveQuoteSchema, type SaveQuoteInput } from "@/lib/quote/schema";
import { computeQuote, EngineError } from "@/lib/quote/engine";
import { canTransition, type QuoteStatus } from "@/lib/quote/status";
import { hasFeature, quotaReached } from "@/lib/billing/plans";
import { getSubscription, monthStartIso } from "@/server/services/org-context";
import { audit, loadOrgSettings } from "@/server/queries/settings";
import { FORBIDDEN, writerSession } from "./helpers";

type Session = NonNullable<Awaited<ReturnType<typeof writerSession>>>;

// Contrôles d'abonnement exécutés côté serveur avant toute création de devis.
async function checkCreationAllowed(session: Session) {
  const sub = await getSubscription(session.profile.organizationId);
  if (!sub.active) return { sub, error: "Abonnement inactif : activez une formule dans la page Abonnement." };
  const { count } = await session.supabase
    .from("quotes")
    .select("id", { count: "exact", head: true })
    .gte("created_at", monthStartIso());
  if (quotaReached(sub.plan, count ?? 0)) {
    return { sub, error: "Quota mensuel de devis atteint pour votre formule." };
  }
  return { sub, error: undefined };
}

export async function saveQuote(input: unknown): Promise<{ error?: string; redirectTo?: string }> {
  try {
    return await saveQuoteImpl(input);
  } catch (e) {
    if (isRedirectError(e)) throw e;
    console.error("saveQuote failed", e);
    return { error: `Enregistrement impossible : ${e instanceof Error ? e.message : "erreur serveur"}` };
  }
}

async function saveQuoteImpl(input: unknown): Promise<{ error?: string; redirectTo?: string }> {
  const session = await writerSession();
  if (!session) return FORBIDDEN;
  const parsed = saveQuoteSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d: SaveQuoteInput = parsed.data;
  const { supabase, profile } = session;

  let sub;
  if (!d.quote_id) {
    const check = await checkCreationAllowed(session);
    if (check.error) return { error: check.error };
    sub = check.sub;
  } else {
    sub = await getSubscription(profile.organizationId);
    if (!sub.active) return { error: "Abonnement inactif : activez une formule dans la page Abonnement." };
  }

  const advanced =
    d.mode === "margin" || Object.keys(d.category_margin_rates).length > 0 || d.lines.some((l) => l.margin_rate != null);
  if (advanced && !hasFeature(sub.plan, "advanced_margins")) {
    return { error: "Les marges avancées nécessitent la formule Pro ou Business." };
  }

  let projectId = d.project_id;
  if (d.quote_id) {
    const { data: q } = await supabase.from("quotes").select("project_id").eq("id", d.quote_id).maybeSingle();
    if (!q) return { error: "Devis introuvable." };
    projectId = q.project_id;
  }
  const { data: project } = await supabase.from("projects").select("*, customers(*)").eq("id", projectId).maybeSingle();
  if (!project) return { error: "Projet introuvable." };
  const customer = project.customers as Record<string, unknown>;

  let result;
  try {
    result = computeQuote({
      mode: d.mode,
      defaultMarginRate: d.default_margin_rate,
      categoryMarginRates: d.category_margin_rates,
      lines: d.lines.map((l) => ({
        category: l.category,
        label: l.label,
        quantity: l.quantity,
        unitCost: l.unit_cost_ht,
        marginRate: l.margin_rate,
        discountRate: l.discount_rate,
        vatRate: l.vat_rate,
      })),
    });
  } catch (e) {
    if (e instanceof EngineError) return { error: e.message };
    throw e;
  }

  const productIds = [...new Set(d.lines.map((l) => l.product_id).filter(Boolean))] as string[];
  const { data: products } = productIds.length
    ? await supabase.from("products").select("id, name, brand, reference, category, unit, purchase_price_ht, sale_price_ht, vat_rate, description").in("id", productIds)
    : { data: [] };
  const productById = new Map((products ?? []).map((p) => [p.id as string, p]));
  if (productIds.some((id) => !productById.has(id))) return { error: "Produit du catalogue introuvable." };

  const { org, settings } = await loadOrgSettings(supabase, profile.organizationId);
  const snapshot = {
    generated_at: new Date().toISOString(),
    organization: org && {
      name: org.name, siret: org.siret, vat_number: org.vat_number, email: org.email, phone: org.phone,
      address: org.address, postal_code: org.postal_code, city: org.city, logo_path: settings?.logo_path ?? null,
    },
    customer: customer && {
      name: customer.name, type: customer.type, address: customer.address, postal_code: customer.postal_code,
      city: customer.city, email: customer.email, phone: customer.phone, siret: customer.siret,
    },
    project: {
      name: project.name, site_address: project.site_address, description: project.description,
      installation_type: project.installation_type, connection_type: project.connection_type, sizing: project.sizing,
    },
    document: settings && {
      payment_terms: settings.payment_terms, delay_text: settings.delay_text, terms_and_conditions: settings.terms_and_conditions,
      bank_details: settings.bank_details, pdf_template: settings.pdf_template, pdf_accent_color: settings.pdf_accent_color,
      pdf_intro_text: settings.pdf_intro_text, pdf_footer_text: settings.pdf_footer_text,
    },
    currency: d.currency,
    pricing: { mode: d.mode, default_margin_rate: d.default_margin_rate, category_margin_rates: d.category_margin_rates },
    form: d.form ?? null,
  };

  const items = d.lines.map((l, i) => ({
    product_id: l.product_id ?? null,
    cost_category: l.category,
    label: l.label,
    quantity: l.quantity,
    unit: l.unit,
    unit_cost_ht: l.unit_cost_ht,
    margin_rate: l.margin_rate ?? null,
    discount_rate: l.discount_rate,
    vat_rate: l.vat_rate,
    product_snapshot: l.product_id ? productById.get(l.product_id) : {},
    unit_sale_ht: result.lines[i].unitSale,
    line_total_ht: result.lines[i].saleHt,
  }));

  const connection_costs = d.lines
    .map((l, i) => ({ l, i }))
    .filter(({ l }) => l.category === "connection" && l.connection_key)
    .map(({ l }) => ({
      connection_type: project.connection_type,
      item_key: l.connection_key,
      label: l.label,
      amount_ht: l.unit_cost_ht,
      vat_rate: l.vat_rate,
      source: l.connection_source ?? "manual",
      notes: l.connection_notes ?? null,
    }));

  const { data, error } = await supabase.rpc("save_quote", {
    p: {
      quote_id: d.quote_id ?? null,
      project_id: projectId,
      valid_until: d.valid_until,
      notes: d.notes ?? null,
      currency: d.currency,
      new_version: d.new_version,
      snapshot,
      totals: { ...result.totals, currency: d.currency, total_ht: result.totals.totalHt, total_ttc: result.totals.totalTtc, total_cost: result.totals.totalCost },
      items,
      connection_costs,
    },
  });
  if (error) {
    return { error: error.message.includes("accepted") ? "Un devis accepté ne peut plus être modifié." : `Enregistrement du devis impossible : ${error.message}` };
  }

  await audit(supabase, profile.organizationId, d.quote_id ? "quote.updated" : "quote.created", "quote", data.quote_id, {
    version: data.version, reference: data.reference, total_ht: result.totals.totalHt,
  });
  revalidatePath("/quotes");
  revalidatePath("/dashboard");
  return { redirectTo: `/quotes/${data.quote_id}` };
}

export async function changeQuoteStatus(quoteId: string, to: QuoteStatus): Promise<{ error?: string; warning?: string }> {
  const session = await writerSession();
  if (!session) return FORBIDDEN;
  const { supabase, profile } = session;
  const { data: q } = await supabase.from("quotes").select("status, reference").eq("id", quoteId).maybeSingle();
  if (!q) return { error: "Devis introuvable." };
  if (!canTransition(q.status as QuoteStatus, to)) return { error: "Changement de statut non autorisé." };
  const { error } = await supabase.rpc("set_quote_status", { p_quote: quoteId, p_status: to });
  if (error) return { error: "Changement de statut impossible." };
  await audit(supabase, profile.organizationId, "quote.status_changed", "quote", quoteId, { from: q.status, to, reference: q.reference });
  revalidatePath(`/quotes/${quoteId}`);
  revalidatePath("/quotes");
  revalidatePath("/dashboard");
  revalidatePath("/catalog");
  if (to === "accepted") return { warning: await stockWarningAfterAcceptance(supabase, quoteId) };
  return {};
}

// Après l'acceptation le stock a déjà été décrémenté : on signale les produits tombés à zéro, négatifs ou sous leur seuil.
async function stockWarningAfterAcceptance(supabase: SupabaseClient, quoteId: string): Promise<string | undefined> {
  try {
    const { data: q } = await supabase.from("quotes").select("current_version").eq("id", quoteId).maybeSingle();
    if (!q) return;
    const { data: v } = await supabase.from("quote_versions").select("id").eq("quote_id", quoteId).eq("version", q.current_version).maybeSingle();
    if (!v) return;
    const { data: items } = await supabase.from("quote_items").select("product_id").eq("quote_version_id", v.id).not("product_id", "is", null);
    const ids = [...new Set((items ?? []).map((i) => i.product_id as string))];
    if (!ids.length) return;
    const { data: prods } = await supabase.from("products").select("id, name, unit, track_stock, stock_qty, stock_alert_qty").in("id", ids);
    const lines = (prods ?? [])
      .filter((p) => p.track_stock && (Number(p.stock_qty) < 0 || (Number(p.stock_alert_qty) > 0 && Number(p.stock_qty) <= Number(p.stock_alert_qty))))
      .map((p) => Number(p.stock_qty) < 0 ? `${p.name} : stock négatif (${Number(p.stock_qty)} ${p.unit}), il manque du matériel.` : `${p.name} : stock bas (${Number(p.stock_qty)} ${p.unit}).`);
    return lines.length ? `Stock mis à jour. Attention : ${lines.join(" ")}` : undefined;
  } catch {
    return undefined;
  }
}

export async function duplicateQuote(quoteId: string): Promise<{ error?: string }> {
  const session = await writerSession();
  if (!session) return FORBIDDEN;
  const { supabase, profile } = session;
  const check = await checkCreationAllowed(session);
  if (check.error) return { error: check.error };

  const { data: q } = await supabase.from("quotes").select("project_id, current_version, reference, currency").eq("id", quoteId).maybeSingle();
  if (!q) return { error: "Devis introuvable." };
  const { data: v } = await supabase
    .from("quote_versions")
    .select("id, snapshot, totals, notes")
    .eq("quote_id", quoteId)
    .eq("version", q.current_version)
    .single();
  if (!v) return { error: "Version introuvable." };
  const [{ data: items }, { data: conn }, { settings }] = await Promise.all([
    supabase
      .from("quote_items")
      .select("product_id, cost_category, label, quantity, unit, unit_cost_ht, margin_rate, discount_rate, vat_rate, product_snapshot, unit_sale_ht, line_total_ht")
      .eq("quote_version_id", v.id)
      .order("position"),
    supabase.from("connection_costs").select("connection_type, item_key, label, amount_ht, vat_rate, source, notes").eq("quote_version_id", v.id),
    loadOrgSettings(supabase, profile.organizationId),
  ]);

  const valid = new Date();
  valid.setDate(valid.getDate() + (settings?.quote_validity_days ?? 30));
  const { data, error } = await supabase.rpc("save_quote", {
    p: {
      project_id: q.project_id,
      valid_until: valid.toISOString().slice(0, 10),
      notes: v.notes,
      currency: q.currency,
      snapshot: v.snapshot,
      totals: v.totals,
      items,
      connection_costs: conn,
    },
  });
  if (error) return { error: "Duplication impossible." };
  await audit(supabase, profile.organizationId, "quote.duplicated", "quote", data.quote_id, { from: q.reference, reference: data.reference });
  revalidatePath("/quotes");
  redirect(`/quotes/${data.quote_id}`);
}

export async function deleteQuote(quoteId: string): Promise<{ error?: string }> {
  const session = await writerSession();
  if (!session) return FORBIDDEN;
  const { supabase, profile } = session;
  const { data: q } = await supabase.from("quotes").select("status, reference").eq("id", quoteId).maybeSingle();
  if (!q) return { error: "Devis introuvable." };
  if (q.status !== "draft") return { error: "Seuls les brouillons peuvent être supprimés." };
  const { error } = await supabase.from("quotes").delete().eq("id", quoteId);
  if (error) return { error: "Suppression impossible." };
  await audit(supabase, profile.organizationId, "quote.deleted", "quote", quoteId, { reference: q.reference });
  revalidatePath("/quotes");
  redirect("/quotes");
}

export async function convertQuoteToProject(quoteId: string): Promise<{ error?: string }> {
  const session = await writerSession();
  if (!session) return FORBIDDEN;
  const { supabase, profile } = session;
  const { data: q } = await supabase.from("quotes").select("status, project_id, reference").eq("id", quoteId).maybeSingle();
  if (!q || q.status !== "accepted") return { error: "Seul un devis accepté peut être transformé en projet." };
  const { error } = await supabase.from("projects").update({ status: "in_progress", accepted_quote_id: quoteId }).eq("id", q.project_id);
  if (error) return { error: "Transformation impossible." };
  await audit(supabase, profile.organizationId, "quote.converted_to_project", "quote", quoteId, { reference: q.reference });
  revalidatePath(`/projects/${q.project_id}`);
  revalidatePath(`/quotes/${quoteId}`);
  return {};
}
