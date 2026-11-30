import type { SupabaseClient } from "@supabase/supabase-js";

export async function loadOrgSettings(supabase: SupabaseClient, orgId: string) {
  const [{ data: org }, { data: settings }] = await Promise.all([
    supabase.from("organizations").select("*").eq("id", orgId).maybeSingle(),
    supabase.from("organization_settings").select("*").eq("organization_id", orgId).maybeSingle(),
  ]);
  return { org, settings };
}

export async function audit(
  supabase: SupabaseClient,
  orgId: string,
  action: string,
  entityType: string,
  entityId: string | null,
  metadata: Record<string, unknown> = {},
) {
  // Un échec de journalisation ne doit pas bloquer l'opération métier déjà effectuée.
  await supabase.rpc("log_audit", { p_org: orgId, p_action: action, p_entity_type: entityType, p_entity_id: entityId, p_metadata: metadata });
}
