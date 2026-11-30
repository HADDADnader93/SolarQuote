"use server";

import { revalidatePath } from "next/cache";
import { Resend } from "resend";
import { z } from "zod";
import { audit, loadOrgSettings } from "@/server/queries/settings";
import { getSubscription } from "@/server/services/org-context";
import { loadQuoteDocument } from "@/server/services/quote-document";
import { renderQuotePdf } from "@/server/services/quote-pdf";
import { FORBIDDEN, writerSession } from "./helpers";

const schema = z.object({
  to: z.email("Adresse e-mail invalide."),
  message: z.string().max(2000).optional(),
});

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export async function sendQuoteEmail(quoteId: string, input: { to: string; message?: string }): Promise<{ error?: string }> {
  const session = await writerSession();
  if (!session) return FORBIDDEN;
  const { supabase, profile } = session;

  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Données invalides." };

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return { error: "L'envoi d'e-mails n'est pas configuré (RESEND_API_KEY / EMAIL_FROM)." };

  const sub = await getSubscription(profile.organizationId);
  if (!sub.active) return { error: "Abonnement inactif." };

  const doc = await loadQuoteDocument(supabase, quoteId);
  if (!doc) return { error: "Devis introuvable." };
  if (["rejected", "expired"].includes(doc.quote.status)) return { error: "Ce devis ne peut plus être envoyé." };

  const { org } = await loadOrgSettings(supabase, profile.organizationId);
  const pdf = await renderQuotePdf(supabase, doc);
  const name = org?.name ?? "Votre installateur";
  const body = parsed.data.message?.trim();

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from: `${name.replace(/[<>"]/g, "")} <${from}>`,
    to: parsed.data.to,
    replyTo: org?.email || undefined,
    subject: `Devis ${doc.quote.reference} — ${name}`,
    html: `<p>Bonjour,</p><p>${body ? esc(body).replace(/\n/g, "<br>") : "Veuillez trouver ci-joint notre devis."}</p><p>Devis ${esc(doc.quote.reference)}, valable jusqu'au ${doc.quote.valid_until ?? "—"}.</p><p>Cordialement,<br>${esc(name)}</p>`,
    attachments: [{ filename: `${doc.quote.reference}-v${doc.version.version}.pdf`, content: pdf }],
  });
  if (error) return { error: "L'e-mail n'a pas pu être envoyé." };

  if (["draft", "pending"].includes(doc.quote.status)) {
    await supabase.rpc("set_quote_status", { p_quote: quoteId, p_status: "sent" });
  }
  await audit(supabase, profile.organizationId, "quote.emailed", "quote", quoteId, { to: parsed.data.to, version: doc.version.version });
  revalidatePath(`/quotes/${quoteId}`);
  revalidatePath("/quotes");
  return {};
}
