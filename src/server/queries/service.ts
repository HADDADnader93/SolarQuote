import type { SupabaseClient } from "@supabase/supabase-js";

export async function loadPeople(supabase: SupabaseClient) {
  const { data } = await supabase.from("profiles").select("id, full_name, role").eq("is_active", true).order("full_name");
  return (data ?? []).map((p) => ({ value: p.id as string, label: `${p.full_name || "Sans nom"}${p.role === "technician" ? " · technicien" : ""}` }));
}
