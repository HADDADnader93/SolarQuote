"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit, loadOrgSettings } from "@/server/queries/settings";
import { getSubscription } from "@/server/services/org-context";
import { loadQuoteDocument } from "@/server/services/quote-document";
import { renderQuotePdf } from "@/server/services/quote-pdf";
import { button, esc, mailConfigured, portalQuoteUrl, sendMail } from "@/server/services/mail";
import { inviteCustomer } from "./portal";
import { FORBIDDEN, writerSession } from "./helpers";

const schema = z.object({
  to: z.email("Adresse e-mail invalide."),
  message: z.string().max(2000).optional(),
  invite: z.boolean().optional(),
});

export async function sendQuoteEmail(quoteId: string, input: { to: string; message?: string; invite?: boolean }): Promise<{ error?: string }> {
  const session = await writerSession();
  if (!session) return FORBIDDEN;
  const { supabase, profile } = session;

  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Données invalides." };

  const sub = await getSubscription(profile.organizationId);
  if (!sub.active) return { error: "Abonnement inactif." };

  const doc = await loadQuoteDocument(supabase, quoteId);
  if (!doc) return { error: "Devis introuvable." };
  if (["rejected", "expired"].includes(doc.quote.status)) return { error: "Ce devis ne peut plus être envoyé." };

  // Le devis est publié dans l'espace client même si l'e-mail échoue.
  if (["draft", "pending"].includes(doc.quote.status)) {
    const { error: se } = await supabase.rpc("set_quote_status", { p_quote: quoteId, p_status: "sent" });
    if (se) return { error: `Impossible de passer le devis au statut « Envoyé » : ${se.message}` };
  }
  const NOT_SENT = "Le devis est disponible dans l'espace client, mais l'e-mail n'a pas pu être envoyé";

  // Lien vers l'espace client : invitation à la volée si le client n'a pas encore d'accès et que l'utilisateur l'a demandé.
  let { data: acc } = await supabase.from("customer_accounts").select("is_active").eq("customer_id", doc.quote.customer_id).maybeSingle();
  let inviteNote = "";
  if (!acc && parsed.data.invite) {
    const r = await inviteCustomer(doc.quote.customer_id);
    if (r.error) inviteNote = ` L'invitation au portail a échoué : ${r.error}`;
    else acc = { is_active: true };
  }
  const portal = acc?.is_active ? portalQuoteUrl(quoteId) : null;

  if (!mailConfigured()) {
    revalidatePath(`/quotes/${quoteId}`);
    revalidatePath("/quotes");
    return { error: `${NOT_SENT} (RESEND_API_KEY / EMAIL_FROM non configurés).${inviteNote}` };
  }

  const { org } = await loadOrgSettings(supabase, profile.organizationId);
  const pdf = await renderQuotePdf(supabase, doc);
  const name = org?.name ?? "Votre installateur";
  const body = parsed.data.message?.trim();

  const sent = await sendMail({
    fromName: name,
    to: parsed.data.to,
    replyTo: org?.email,
    subject: `Devis ${doc.quote.reference} — ${name}`,
    html: `<p>Bonjour,</p><p>${body ? esc(body).replace(/\n/g, "<br>") : "Veuillez trouver ci-joint notre devis."}</p><p>Devis ${esc(doc.quote.reference)}, valable jusqu'au ${doc.quote.valid_until ?? "—"}.</p>${
      portal ? `<p>Vous pouvez le consulter, l'accepter ou le refuser directement depuis votre espace client :</p>${button(portal, "Consulter mon devis")}` : ""
    }<p>Cordialement,<br>${esc(name)}</p>`,
    attachments: [{ filename: `${doc.quote.reference}-v${doc.version.version}.pdf`, content: pdf }],
  });
  if (sent.error) {
    revalidatePath(`/quotes/${quoteId}`);
    revalidatePath("/quotes");
    return { error: `${NOT_SENT} : ${sent.error}${inviteNote}` };
  }

  await audit(supabase, profile.organizationId, "quote.emailed", "quote", quoteId, { to: parsed.data.to, version: doc.version.version });
  revalidatePath(`/quotes/${quoteId}`);
  revalidatePath("/quotes");
  return inviteNote ? { error: `E-mail envoyé.${inviteNote}` } : {};
}
