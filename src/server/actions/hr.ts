"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { CONTRACTS, leaveError } from "@/lib/hr/leave";
import { audit } from "@/server/queries/settings";
import { type FormState, zodState } from "./helpers";

async function adminSession() {
  const s = await requireSession();
  return s.profile.role === "admin" ? s : null;
}
const NO: FormState = { error: "Réservé aux administrateurs." };

const opt = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (v === "" || v == null ? undefined : v), schema.optional());
const date = opt(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide."));
const uuid = opt(z.string().uuid());

const employeeSchema = z.object({
  full_name: z.string().trim().min(2, "Nom requis.").max(200),
  email: opt(z.email("E-mail invalide.")),
  phone: opt(z.string().trim().max(30)),
  job_title: opt(z.string().trim().max(120)),
  department: opt(z.string().trim().max(120)),
  contract_type: z.enum(Object.keys(CONTRACTS) as [keyof typeof CONTRACTS, ...(keyof typeof CONTRACTS)[]]),
  hire_date: date,
  end_date: date,
  manager_id: uuid,
  profile_id: uuid,
  notes: opt(z.string().trim().max(2000)),
});

export async function saveEmployee(id: string | null, _: FormState, fd: FormData): Promise<FormState> {
  const s = await adminSession();
  if (!s) return NO;
  const p = employeeSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return zodState(p.error);
  if (p.data.hire_date && p.data.end_date && p.data.end_date < p.data.hire_date) return { error: "La date de fin précède la date d'embauche.", fieldErrors: { end_date: "Doit suivre l'embauche." } };
  if (id && p.data.manager_id === id) return { error: "Un salarié ne peut pas être son propre responsable." };
  const clean = Object.fromEntries(Object.entries(p.data).map(([k, v]) => [k, v ?? null]));
  const orgId = s.profile.organizationId;
  let empId = id;
  if (id) {
    const { error } = await s.supabase.from("employees").update(clean).eq("id", id);
    if (error) return { error: error.code === "23505" ? "Ce compte est déjà lié à une autre fiche." : "Enregistrement impossible." };
  } else {
    const { data, error } = await s.supabase.from("employees").insert({ ...clean, organization_id: orgId }).select("id").single();
    if (error) return { error: error.code === "23505" ? "Ce compte est déjà lié à une autre fiche." : "Enregistrement impossible." };
    empId = data.id;
  }
  await audit(s.supabase, orgId, id ? "employee.update" : "employee.create", "employee", empId!, {});
  revalidatePath("/hr", "layout");
  redirect(`/hr/${empId}`);
}

export async function setEmployeeActive(id: string, active: boolean): Promise<{ error?: string }> {
  const s = await adminSession();
  if (!s) return { error: NO.error };
  const { error } = await s.supabase.from("employees").update({ is_active: active }).eq("id", id);
  if (error) return { error: "Opération impossible." };
  await audit(s.supabase, s.profile.organizationId, active ? "employee.reactivate" : "employee.deactivate", "employee", id, {});
  revalidatePath("/hr", "layout");
  return {};
}

export async function deleteEmployee(id: string): Promise<{ error?: string }> {
  const s = await adminSession();
  if (!s) return { error: NO.error };
  const { error } = await s.supabase.from("employees").delete().eq("id", id);
  if (error) return { error: "Suppression impossible." };
  await audit(s.supabase, s.profile.organizationId, "employee.delete", "employee", id, {});
  revalidatePath("/hr", "layout");
  redirect("/hr");
}

const typeSchema = z.object({
  name: z.string().trim().min(1, "Nom requis.").max(80),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Couleur invalide."),
  annual_days: opt(z.coerce.number().min(0, "Valeur positive.").max(365)),
});

export async function saveLeaveType(id: string | null, _: FormState, fd: FormData): Promise<FormState> {
  const s = await adminSession();
  if (!s) return NO;
  const p = typeSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return zodState(p.error);
  const row = { name: p.data.name, color: p.data.color, annual_days: p.data.annual_days ?? null };
  const q = id
    ? s.supabase.from("leave_types").update(row).eq("id", id)
    : s.supabase.from("leave_types").insert({ ...row, organization_id: s.profile.organizationId });
  const { error } = await q;
  if (error) return { error: error.code === "23505" ? "Ce type existe déjà." : "Enregistrement impossible." };
  revalidatePath("/hr", "layout");
  return { message: "Enregistré." };
}

export async function setLeaveTypeActive(id: string, active: boolean): Promise<{ error?: string }> {
  const s = await adminSession();
  if (!s) return { error: NO.error };
  const { error } = await s.supabase.from("leave_types").update({ is_active: active }).eq("id", id);
  if (error) return { error: "Opération impossible." };
  revalidatePath("/hr", "layout");
  return {};
}

const allowanceSchema = z.object({
  employee_id: z.string().uuid(),
  leave_type_id: z.string().uuid(),
  year: z.coerce.number().int().min(2000).max(2100),
  allowance: opt(z.coerce.number().min(0).max(365)),
});

// Droit annuel propre à un salarié ; champ vide = retour au droit par défaut du type.
export async function saveAllowance(_: FormState, fd: FormData): Promise<FormState> {
  const s = await adminSession();
  if (!s) return NO;
  const p = allowanceSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return zodState(p.error);
  const key = { employee_id: p.data.employee_id, leave_type_id: p.data.leave_type_id, year: p.data.year };
  const { error } =
    p.data.allowance == null
      ? await s.supabase.from("leave_balances").delete().match(key)
      : await s.supabase.from("leave_balances").upsert({ ...key, allowance: p.data.allowance, organization_id: s.profile.organizationId });
  if (error) return { error: "Enregistrement impossible." };
  revalidatePath("/hr", "layout");
  return { message: "Droits mis à jour." };
}

const requestSchema = z.object({
  employee_id: z.string().uuid(),
  leave_type_id: z.string().uuid("Choisissez un type."),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide."),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide."),
  reason: opt(z.string().trim().max(500)),
});

export async function requestLeave(_: FormState, fd: FormData): Promise<FormState> {
  const s = await requireSession();
  const p = requestSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return zodState(p.error);
  if (p.data.end_date < p.data.start_date) return { error: "La fin précède le début.", fieldErrors: { end_date: "Doit suivre le début." } };
  const { error } = await s.supabase.rpc("request_leave", {
    p_employee: p.data.employee_id, p_type: p.data.leave_type_id, p_start: p.data.start_date, p_end: p.data.end_date, p_reason: p.data.reason ?? "",
  });
  if (error) return { error: leaveError(error.message) };
  revalidatePath("/hr", "layout");
  return { message: "Demande envoyée." };
}

export async function reviewLeave(id: string, approve: boolean, comment: string): Promise<{ error?: string }> {
  const s = await requireSession();
  const { error } = await s.supabase.rpc("review_leave", { p_request: id, p_approve: approve, p_comment: comment.slice(0, 500) });
  if (error) return { error: leaveError(error.message) };
  await audit(s.supabase, s.profile.organizationId, approve ? "leave.approve" : "leave.reject", "leave_request", id, {});
  revalidatePath("/hr", "layout");
  return {};
}

export async function cancelLeave(id: string): Promise<{ error?: string }> {
  const s = await requireSession();
  const { error } = await s.supabase.rpc("cancel_leave", { p_request: id });
  if (error) return { error: leaveError(error.message) };
  revalidatePath("/hr", "layout");
  return {};
}
