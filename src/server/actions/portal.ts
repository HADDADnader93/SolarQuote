"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requirePortal } from "@/lib/auth/portal";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyTeam } from "@/server/services/mail";
import { inviteRedirect, sendAccessLink } from "@/server/services/invites";
import { KINDS } from "@/lib/service/tickets";
import { FORBIDDEN, type FormState, writerSession } from "./helpers";

// --- Côté équipe : gérer l'accès d'un client ---------------------------------

export async function inviteCustomer(customerId: string): Promise<FormState> {
  const s = await writerSession();
  if (!s) return FORBIDDEN;
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!site) return { error: "NEXT_PUBLIC_SITE_URL n'est pas configurée." };

  const { data: c } = await s.supabase.from("customers").select("id, name, email, organization_id").eq("id", customerId).maybeSingle();
  if (!c) return { error: "Client introuvable." };
  if (!c.email || !z.email().safeParse(c.email).success) return { error: "Renseignez d'abord une adresse e-mail valide sur la fiche client." };
  const { data: existing } = await s.supabase.from("customer_accounts").select("id").eq("customer_id", customerId).maybeSingle();
  if (existing) return { error: "Ce client a déjà un accès." };

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.inviteUserByEmail(c.email, {
    data: { full_name: c.name, portal: true },
    redirectTo: inviteRedirect(),
  });
  if (error || !data.user) {
    console.error("inviteCustomer: invitation Supabase refusée", error);
    const msg = error?.message ?? "";
    if (/already|registered/i.test(msg)) return linkExistingUser(admin, c);
    if (/rate limit/i.test(msg)) return { error: "Limite d'envoi d'e-mails Supabase atteinte : patientez ou configurez un SMTP (Authentication → SMTP)." };
    return { error: `Invitation refusée par Supabase : ${msg || "erreur inconnue"}` };
  }
  const { error: ae } = await admin.from("customer_accounts").insert({
    organization_id: c.organization_id, customer_id: c.id, auth_user_id: data.user.id, email: c.email,
  });
  if (ae) {
    console.error("inviteCustomer: création du compte client impossible", ae);
    await admin.auth.admin.deleteUser(data.user.id);
    return { error: `Compte client non créé : ${ae.message}` };
  }
  revalidatePath(`/customers/${customerId}`);
  return { message: `Invitation envoyée à ${c.email}.` };
}

// Un compte créé par une invitation précédente (non rattaché) est réutilisé ; un compte équipe ou déjà client est refusé.
async function linkExistingUser(
  admin: ReturnType<typeof createAdminClient>,
  c: { id: string; email: string | null; organization_id: string },
): Promise<FormState> {
  const email = (c.email ?? "").toLowerCase();
  let user: { id: string } | undefined;
  for (let page = 1; page <= 20 && !user; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) return { error: `Lecture des comptes impossible : ${error.message}` };
    user = data.users.find((u) => u.email?.toLowerCase() === email);
    if (data.users.length < 200) break;
  }
  if (!user) return { error: "Cette adresse e-mail possède déjà un compte, introuvable dans la liste." };
  const [{ data: prof }, { data: acc }] = await Promise.all([
    admin.from("profiles").select("id").eq("id", user.id).maybeSingle(),
    admin.from("customer_accounts").select("id").eq("auth_user_id", user.id).maybeSingle(),
  ]);
  if (prof) return { error: "Cette adresse appartient à un membre de l'équipe : utilisez une autre adresse pour le client." };
  if (acc) return { error: "Cette adresse est déjà liée à un autre client." };
  const { error } = await admin.from("customer_accounts").insert({
    organization_id: c.organization_id, customer_id: c.id, auth_user_id: user.id, email: c.email,
  });
  if (error) return { error: `Compte client non créé : ${error.message}` };
  await sendAccessLink(admin, user.id);
  revalidatePath(`/customers/${c.id}`);
  return { message: `Compte existant rattaché à ${c.email}. Un e-mail pour définir le mot de passe a été envoyé.` };
}

export async function resendCustomerAccess(customerId: string): Promise<FormState> {
  const s = await writerSession();
  if (!s) return FORBIDDEN;
  const { data: acc } = await s.supabase.from("customer_accounts").select("auth_user_id, email, is_active").eq("customer_id", customerId).maybeSingle();
  if (!acc) return { error: "Ce client n'a pas encore de compte." };
  if (!acc.is_active) return { error: "L'accès est suspendu : réactivez-le d'abord." };
  const r = await sendAccessLink(createAdminClient(), acc.auth_user_id);
  return r.error ? r : { message: `Nouveau lien envoyé à ${acc.email}.` };
}

export async function setCustomerAccess(customerId: string, active: boolean): Promise<FormState> {
  const s = await writerSession();
  if (!s) return FORBIDDEN;
  const { error, count } = await s.supabase.from("customer_accounts").update({ is_active: active }, { count: "exact" }).eq("customer_id", customerId);
  if (error || !count) return { error: "Modification impossible." };
  revalidatePath(`/customers/${customerId}`);
  return {};
}

export async function removeCustomerAccess(customerId: string): Promise<FormState> {
  const s = await writerSession();
  if (!s) return FORBIDDEN;
  const { data: acc } = await s.supabase.from("customer_accounts").select("auth_user_id").eq("customer_id", customerId).maybeSingle();
  if (!acc) return { error: "Aucun accès à retirer." };
  const { error } = await createAdminClient().auth.admin.deleteUser(acc.auth_user_id);
  if (error) return { error: "Suppression impossible." };
  revalidatePath(`/customers/${customerId}`);
  return {};
}

// --- Côté client -------------------------------------------------------------

export async function respondToQuote(quoteId: string, _: FormState, fd: FormData): Promise<FormState> {
  const { supabase, overview } = await requirePortal();
  const decision = fd.get("decision");
  if (decision !== "accept" && decision !== "reject") return { error: "Réponse invalide." };
  const accept = decision === "accept";
  const comment = String(fd.get("comment") ?? "").trim();
  if (comment.length > 2000) return { error: "Commentaire trop long (2000 caractères max)." };
  const { error } = await supabase.rpc("portal_respond_quote", { p_quote: quoteId, p_accept: accept, p_comment: comment || null });
  if (error) {
    if (/expired/.test(error.message)) return { error: "Ce devis a expiré. Contactez votre interlocuteur." };
    if (/answerable/.test(error.message)) return { error: "Ce devis a déjà reçu une réponse." };
    return { error: "Réponse impossible, réessayez." };
  }
  await notifyTeam(
    quoteId,
    accept ? "Devis accepté par le client" : "Devis refusé par le client",
    `${overview.customer_name} a ${accept ? "accepté" : "refusé"} le devis.${comment ? `\n\nCommentaire : ${comment}` : ""}`,
  );
  revalidatePath("/portal", "layout");
  return { message: accept ? "Merci, votre acceptation est enregistrée." : "Votre refus est enregistré." };
}

const ticketSchema = z.object({
  title: z.string().trim().min(3, "3 caractères minimum.").max(200),
  description: z.string().trim().max(4000, "4000 caractères max.").optional(),
  kind: z.enum(Object.keys(KINDS) as [keyof typeof KINDS, ...(keyof typeof KINDS)[]]),
  project_id: z.string().uuid().optional(),
});

export async function createPortalTicket(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requirePortal();
  const parsed = ticketSchema.safeParse({
    title: fd.get("title"),
    description: String(fd.get("description") ?? "") || undefined,
    kind: fd.get("kind"),
    project_id: String(fd.get("project_id") ?? "") || undefined,
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { error: "Certains champs sont invalides.", fieldErrors };
  }
  const p = parsed.data;
  const { data, error } = await supabase.rpc("portal_create_ticket", { p_title: p.title, p_description: p.description ?? null, p_kind: p.kind, p_project: p.project_id ?? null });
  if (error || !data) return { error: "Création impossible, réessayez." };
  revalidatePath("/portal", "layout");
  redirect(`/portal/tickets/${data}`);
}

export async function addPortalComment(ticketId: string, _: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requirePortal();
  const body = String(fd.get("body") ?? "").trim();
  if (!body) return { error: "Message vide.", fieldErrors: { body: "Requis." } };
  if (body.length > 4000) return { error: "Message trop long.", fieldErrors: { body: "4000 caractères max." } };
  const { error } = await supabase.rpc("portal_add_comment", { p_ticket: ticketId, p_body: body });
  if (error) return { error: /closed/.test(error.message) ? "Ce ticket est clos." : "Envoi impossible." };
  revalidatePath(`/portal/tickets/${ticketId}`);
  return { message: "Message envoyé." };
}
