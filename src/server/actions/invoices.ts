"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { canInvoice } from "@/lib/auth/roles";
import { formatDate } from "@/lib/constants";
import type { InvoiceLine, InvoiceStatus } from "@/lib/invoice/summary";
import { audit } from "@/server/queries/settings";
import { loadQuoteDocument } from "@/server/services/quote-document";
import { FORBIDDEN, type FormState, formValues, zodState } from "./helpers";

async function invoiceSession() {
  const session = await requireSession();
  return canInvoice(session.profile.role) ? session : null;
}


function buildSpecs(sizing: Record<string, unknown>): { label: string; value: string }[] {
  const specs: { label: string; value: string | undefined }[] = [
    { label: "Puissance du module", value: sizing.panel_unit_power_wc ? `${sizing.panel_unit_power_wc} Wc` : undefined },
    { label: "Marque des modules", value: [sizing.panel_brand, sizing.panel_reference].filter(Boolean).join(" ") || undefined },
    { label: "Nombre de modules", value: sizing.panel_count ? String(sizing.panel_count) : undefined },
    {
      label: "Onduleur",
      value: [sizing.inverter_count ? `${sizing.inverter_count} ×` : "", sizing.inverter_type, sizing.inverter_power_kw ? `${sizing.inverter_power_kw} kW` : ""].filter(Boolean).join(" ") || undefined,
    },
  ];
  return specs.filter((s): s is { label: string; value: string } => !!s.value);
}

export async function createInvoiceFromQuote(quoteId: string): Promise<{ error?: string }> {
  const session = await invoiceSession();
  if (!session) return FORBIDDEN;
  const { supabase, profile } = session;

  const { data: existing } = await supabase.from("invoices").select("id").eq("quote_id", quoteId).maybeSingle();
  if (existing) redirect(`/invoices/${existing.id}`);

  const doc = await loadQuoteDocument(supabase, quoteId);
  if (!doc) return { error: "Devis introuvable." };
  if (doc.quote.status !== "accepted") return { error: "Seul un devis accepté peut être facturé." };

  const snap = doc.version.snapshot;
  const sizing = (snap.project?.sizing ?? {}) as Record<string, unknown>;
  const lines: InvoiceLine[] = doc.items.map((i) => ({
    label: i.label, quantity: i.quantity, unit: i.unit, unit_sale_ht: i.unit_sale_ht,
    discount_rate: i.discount_rate, vat_rate: i.vat_rate, line_total_ht: i.line_total_ht,
  }));
  const t = doc.version.totals;
  const d = snap.document ?? {};

  const { data: reference, error: refError } = await supabase.rpc("next_invoice_reference", { org: profile.organizationId });
  if (refError || !reference) return { error: "Numérotation impossible : la migration 0009_invoices.sql est-elle appliquée ?" };

  const { data: invoice, error } = await supabase
    .from("invoices")
    .insert({
      organization_id: profile.organizationId,
      quote_id: quoteId,
      quote_version: doc.version.version,
      project_id: doc.quote.project_id,
      customer_id: doc.quote.customer_id,
      reference,
      currency: (t.currency as string | undefined) ?? doc.quote.currency ?? "EUR",
      snapshot: {
        organization: snap.organization ?? {},
        customer: snap.customer ?? {},
        project: { name: snap.project?.name, site_address: snap.project?.site_address },
        quote_reference: doc.quote.reference,
        power_kwc: sizing.total_kwc ?? null,
        specs: buildSpecs(sizing),
        lines,
      },
      total_ht: t.totalHt,
      total_vat: t.totalVat,
      total_ttc: t.totalTtc,
      delivery_text: d.delay_text ?? null,
      validity_text: doc.quote.valid_until ? `Valable jusqu'au ${formatDate(doc.quote.valid_until)}` : null,
      conditions_text: d.terms_and_conditions ?? null,
      created_by: profile.id,
    })
    .select("id")
    .single();
  if (error || !invoice) return { error: "Création de la facture impossible." };

  await audit(supabase, profile.organizationId, "invoice.created", "invoice", invoice.id, { reference, quote: doc.quote.reference });
  revalidatePath("/invoices");
  revalidatePath(`/quotes/${quoteId}`);
  redirect(`/invoices/${invoice.id}`);
}

const optional = z.string().trim().max(4000).optional().transform((v) => (v ? v : null));
const amount = (label: string) => z.coerce.number({ error: `${label} invalide.` }).min(0, `${label} invalide.`).max(100_000_000);

const invoiceSchema = z.object({
  issue_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide."),
  stamp_duty: amount("Montant"),
  advance_rate: amount("Taux").max(100, "Maximum 100 %."),
  financing_label: optional,
  financing_amount: amount("Montant"),
  bank_for: optional,
  delivery_text: optional,
  validity_text: optional,
  conditions_text: optional,
});

export async function saveInvoice(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const session = await invoiceSession();
  if (!session) return FORBIDDEN;
  const parsed = invoiceSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodState(parsed.error, fd);

  const { supabase, profile } = session;
  const { data: inv } = await supabase.from("invoices").select("status").eq("id", id).maybeSingle();
  if (!inv) return { error: "Facture introuvable.", values: formValues(fd) };
  if (inv.status !== "draft") return { error: "Seule une facture en brouillon est modifiable.", values: formValues(fd) };

  const { error } = await supabase.from("invoices").update({ ...parsed.data, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: "Enregistrement impossible.", values: formValues(fd) };
  await audit(supabase, profile.organizationId, "invoice.updated", "invoice", id);
  revalidatePath(`/invoices/${id}`);
  return { message: "Facture enregistrée.", values: formValues(fd) };
}

const TRANSITIONS: Record<InvoiceStatus, InvoiceStatus[]> = {
  draft: ["issued", "cancelled"],
  issued: ["paid", "cancelled"],
  paid: [],
  cancelled: [],
};

export async function setInvoiceStatus(id: string, to: InvoiceStatus): Promise<{ error?: string }> {
  const session = await invoiceSession();
  if (!session) return FORBIDDEN;
  const { supabase, profile } = session;
  const { data: inv } = await supabase.from("invoices").select("status, reference").eq("id", id).maybeSingle();
  if (!inv) return { error: "Facture introuvable." };
  if (!TRANSITIONS[inv.status as InvoiceStatus]?.includes(to)) return { error: "Changement de statut impossible." };
  const { error } = await supabase
    .from("invoices")
    .update({ status: to, updated_at: new Date().toISOString(), paid_at: to === "paid" ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) return { error: "Mise à jour impossible." };
  await audit(supabase, profile.organizationId, "invoice.status_changed", "invoice", id, { reference: inv.reference, from: inv.status, to });
  revalidatePath(`/invoices/${id}`);
  revalidatePath("/invoices");
  return {};
}
