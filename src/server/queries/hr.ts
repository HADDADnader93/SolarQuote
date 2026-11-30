import type { SupabaseClient } from "@supabase/supabase-js";

// Options de sélection pour le formulaire salarié.
export async function employeeFormOptions(supabase: SupabaseClient, excludeId?: string) {
  const [{ data: emps }, { data: profiles }, { data: linked }] = await Promise.all([
    supabase.from("employees").select("id, full_name").eq("is_active", true).order("full_name"),
    supabase.from("profiles").select("id, full_name, role").eq("is_active", true).order("full_name"),
    supabase.from("employees").select("profile_id").not("profile_id", "is", null),
  ]);
  return {
    managers: (emps ?? []).filter((e) => e.id !== excludeId).map((e) => ({ value: e.id as string, label: e.full_name as string })),
    linkedProfileIds: new Set((linked ?? []).map((l) => l.profile_id as string)),
    allProfiles: (profiles ?? []).map((p) => ({ value: p.id as string, label: `${p.full_name || "Sans nom"} (${p.role})` })),
  };
}
