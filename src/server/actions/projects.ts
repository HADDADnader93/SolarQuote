"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { projectSchema } from "@/lib/validation/schemas";
import { computeKwc, validateSizing } from "@/lib/solar/sizing";
import { dbError, FORBIDDEN, type FormState, writerSession, zodState } from "./helpers";

export async function saveProject(id: string | null, input: unknown): Promise<FormState> {
  const session = await writerSession();
  if (!session) return FORBIDDEN;
  const parsed = projectSchema.safeParse(input);
  if (!parsed.success) return zodState(parsed.error);

  // La puissance totale est toujours recalculée côté serveur quand les données le permettent.
  const sizing = { ...parsed.data.sizing };
  const computed = computeKwc(sizing.panel_count, sizing.panel_unit_power_wc);
  if (computed !== undefined) sizing.total_kwc = computed;
  const check = validateSizing(sizing, parsed.data.installation_type);
  if (check.errors.length) return { error: check.errors.join(" ") };

  const { supabase, profile } = session;
  const { data: customer } = await supabase.from("customers").select("id").eq("id", parsed.data.customer_id).maybeSingle();
  if (!customer) return { error: "Client introuvable." };
  if (parsed.data.owner_profile_id) {
    const { data: owner } = await supabase.from("profiles").select("id").eq("id", parsed.data.owner_profile_id).maybeSingle();
    if (!owner) return { error: "Commercial introuvable." };
  }
  const escaped = parsed.data.name.trim().replace(/[\\%_]/g, "\\$&");
  let dup = supabase.from("projects").select("id").ilike("name", escaped).limit(1);
  if (id) dup = dup.neq("id", id);
  const { data: existing } = await dup;
  if (existing?.length) return { error: "Un projet portant ce nom existe déjà. Choisissez un nom différent." };
  const { project_date, owner_profile_id, ...rest } = parsed.data;
  const values = { ...rest, sizing, project_date: project_date || null, owner_profile_id: owner_profile_id ?? null };

  let projectId = id;
  if (id) {
    const { error } = await supabase.from("projects").update({ ...values, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) return { error: "Enregistrement impossible." };
  } else {
    const { data, error } = await supabase
      .from("projects")
      .insert({ ...values, organization_id: profile.organizationId })
      .select("id")
      .single();
    if (error) return { error: "Enregistrement impossible." };
    projectId = data.id;
  }
  revalidatePath("/projects");
  redirect(`/projects/${projectId}`);
}

export async function deleteProject(id: string): Promise<{ error?: string }> {
  const session = await writerSession();
  if (!session) return FORBIDDEN;
  const { error } = await session.supabase.from("projects").delete().eq("id", id);
  if (error) return { error: dbError(error.code, "Ce projet a des devis : supprimez-les d'abord.") };
  revalidatePath("/projects");
  redirect("/projects");
}
