"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { canWrite, requireSession } from "@/lib/auth/session";
import { dueAt, KINDS, parisToDate, parseSla, PRIORITIES, STATUSES, type Priority, type Status } from "@/lib/service/tickets";
import { audit } from "@/server/queries/settings";
import { type FormState, zodState } from "./helpers";

const opt = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (v === "" || v == null ? undefined : v), schema.optional());
const keys = <T extends Record<string, string>>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
const REPORTERS = ["admin", "commercial", "technician"];
const DENIED: FormState = { error: "Vous n'avez pas les droits pour cette action." };

const ticketSchema = z.object({
  customer_id: z.string().uuid("Choisissez un client."),
  project_id: opt(z.string().uuid()),
  title: z.string().trim().min(3, "Titre trop court.").max(200),
  description: opt(z.string().trim().max(4000)),
  kind: z.enum(keys(KINDS)),
  priority: z.enum(keys(PRIORITIES)),
  assigned_to: opt(z.string().uuid()),
});

export async function createTicket(_: FormState, fd: FormData): Promise<FormState> {
  const s = await requireSession();
  if (!REPORTERS.includes(s.profile.role)) return DENIED;
  const p = ticketSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return zodState(p.error);
  const orgId = s.profile.organizationId;
  const { data: set } = await s.supabase.from("organization_settings").select("sav_sla_hours").eq("organization_id", orgId).maybeSingle();
  const due = dueAt(new Date(), p.data.priority as Priority, parseSla(set?.sav_sla_hours));
  const { data, error } = await s.supabase
    .from("service_tickets")
    .insert({
      organization_id: orgId,
      customer_id: p.data.customer_id,
      project_id: p.data.project_id ?? null,
      title: p.data.title,
      description: p.data.description ?? null,
      kind: p.data.kind,
      priority: p.data.priority,
      assigned_to: p.data.assigned_to ?? null,
      status: p.data.assigned_to ? "assigned" : "open",
      due_at: due?.toISOString() ?? null,
      created_by: s.profile.id,
    })
    .select("id")
    .single();
  if (error) return { error: /invalid (project|customer|assignee)/.test(error.message) ? "Client, projet ou assigné incohérent." : "Création impossible." };
  await audit(s.supabase, orgId, "ticket.create", "service_ticket", data.id, {});
  revalidatePath("/service", "layout");
  redirect(`/service/${data.id}`);
}

const manageSchema = z.object({
  priority: z.enum(keys(PRIORITIES)),
  assigned_to: opt(z.string().uuid()),
});

// Priorité et assignation : réservées aux administrateurs et commerciaux.
export async function manageTicket(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const s = await requireSession();
  if (!canWrite(s.profile.role)) return DENIED;
  const p = manageSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return zodState(p.error);
  const { data: t } = await s.supabase.from("service_tickets").select("created_at, status, priority").eq("id", id).maybeSingle();
  if (!t) return { error: "Ticket introuvable." };
  const { data: set } = await s.supabase.from("organization_settings").select("sav_sla_hours").eq("organization_id", s.profile.organizationId).maybeSingle();
  const patch: Record<string, unknown> = { priority: p.data.priority, assigned_to: p.data.assigned_to ?? null };
  if (p.data.priority !== t.priority) patch.due_at = dueAt(new Date(t.created_at), p.data.priority as Priority, parseSla(set?.sav_sla_hours))?.toISOString() ?? null;
  if (t.status === "open" && p.data.assigned_to) patch.status = "assigned";
  if (t.status === "assigned" && !p.data.assigned_to) patch.status = "open";
  const { error } = await s.supabase.from("service_tickets").update(patch).eq("id", id);
  if (error) return { error: "Mise à jour impossible." };
  revalidatePath("/service", "layout");
  return { message: "Ticket mis à jour." };
}

export async function setTicketStatus(id: string, status: string): Promise<{ error?: string }> {
  const s = await requireSession();
  if (!(status in STATUSES)) return { error: "Statut invalide." };
  const { error } = await s.supabase.rpc("set_ticket_status", { p_ticket: id, p_status: status as Status });
  if (error) return { error: "Changement de statut non autorisé." };
  await audit(s.supabase, s.profile.organizationId, "ticket.status", "service_ticket", id, { status });
  revalidatePath("/service", "layout");
  return {};
}

export async function deleteTicket(id: string): Promise<{ error?: string }> {
  const s = await requireSession();
  if (s.profile.role !== "admin") return { error: "Réservé aux administrateurs." };
  const { error } = await s.supabase.from("service_tickets").delete().eq("id", id);
  if (error) return { error: "Suppression impossible." };
  await audit(s.supabase, s.profile.organizationId, "ticket.delete", "service_ticket", id, {});
  revalidatePath("/service", "layout");
  redirect("/service");
}

export async function addComment(ticketId: string, _: FormState, fd: FormData): Promise<FormState> {
  const s = await requireSession();
  if (!REPORTERS.includes(s.profile.role)) return DENIED;
  const body = String(fd.get("body") ?? "").trim();
  if (!body) return { error: "Message vide.", fieldErrors: { body: "Requis." } };
  if (body.length > 4000) return { error: "Message trop long.", fieldErrors: { body: "4000 caractères max." } };
  const { error } = await s.supabase.from("ticket_comments").insert({ organization_id: s.profile.organizationId, ticket_id: ticketId, author_id: s.profile.id, body, visible_to_customer: fd.get("visible_to_customer") === "on" });
  if (error) return { error: "Envoi impossible." };
  revalidatePath(`/service/${ticketId}`);
  return { message: "Commentaire ajouté." };
}

const interventionSchema = z.object({
  technician_id: z.string().uuid("Choisissez un technicien."),
  scheduled_at: z.string().min(1, "Date requise."),
  duration_minutes: opt(z.coerce.number().int().min(1).max(1440)),
});

export async function addIntervention(ticketId: string, _: FormState, fd: FormData): Promise<FormState> {
  const s = await requireSession();
  if (!REPORTERS.includes(s.profile.role)) return DENIED;
  const p = interventionSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return zodState(p.error);
  const when = parisToDate(p.data.scheduled_at);
  if (!when) return { error: "Date invalide.", fieldErrors: { scheduled_at: "Date invalide." } };
  const { error } = await s.supabase.from("interventions").insert({
    organization_id: s.profile.organizationId,
    ticket_id: ticketId,
    technician_id: p.data.technician_id,
    scheduled_at: when.toISOString(),
    duration_minutes: p.data.duration_minutes ?? null,
  });
  if (error) return { error: "Planification non autorisée ou impossible." };
  revalidatePath("/service", "layout");
  return { message: "Intervention planifiée." };
}

export async function closeIntervention(id: string, ticketId: string, outcome: "done" | "cancelled", report: string, minutes: number | null): Promise<{ error?: string }> {
  const s = await requireSession();
  if (!REPORTERS.includes(s.profile.role)) return { error: DENIED.error };
  if (outcome === "done" && !report.trim()) return { error: "Le compte rendu est requis." };
  const patch = { status: outcome, report: report.trim().slice(0, 4000) || null, ...(minutes && minutes > 0 && minutes <= 1440 ? { duration_minutes: Math.round(minutes) } : {}) };
  const { data, error } = await s.supabase.from("interventions").update(patch).eq("id", id).eq("ticket_id", ticketId).select("id");
  if (error || !data?.length) return { error: "Mise à jour non autorisée." };
  revalidatePath("/service", "layout");
  return {};
}

const slaSchema = z.object({
  low: opt(z.coerce.number().positive().max(8760)),
  normal: opt(z.coerce.number().positive().max(8760)),
  high: opt(z.coerce.number().positive().max(8760)),
  urgent: opt(z.coerce.number().positive().max(8760)),
});

export async function saveSla(_: FormState, fd: FormData): Promise<FormState> {
  const s = await requireSession();
  if (s.profile.role !== "admin") return { error: "Réservé aux administrateurs." };
  const p = slaSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return zodState(p.error);
  const sla = Object.fromEntries(Object.entries(p.data).filter(([, v]) => v != null));
  const { error } = await s.supabase.from("organization_settings").update({ sav_sla_hours: sla }).eq("organization_id", s.profile.organizationId);
  if (error) return { error: "Enregistrement impossible." };
  revalidatePath("/service", "layout");
  return { message: "Délais enregistrés (appliqués aux nouveaux tickets)." };
}
