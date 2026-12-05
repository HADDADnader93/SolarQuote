import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// Page d'accueil selon le type de compte : équipe, client, ou aucun rattachement.
export async function homePath(supabase: SupabaseClient): Promise<string> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return "/login";
  const { data: profile } = await supabase.from("profiles").select("id").eq("auth_user_id", auth.user.id).eq("is_active", true).limit(1).maybeSingle();
  if (profile) return "/dashboard";
  const { data: account } = await supabase.from("customer_accounts").select("id").eq("auth_user_id", auth.user.id).eq("is_active", true).maybeSingle();
  return account ? "/portal" : "/login?error=no-organization";
}
