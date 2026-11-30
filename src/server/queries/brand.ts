import type { SupabaseClient } from "@supabase/supabase-js";
import { brandFromSettings } from "@/lib/brand/theme";

export async function loadBrand(supabase: SupabaseClient, orgId: string) {
  const { data } = await supabase.from("organization_settings").select("logo_path,brand_name,brand_primary,brand_dark,brand_font,brand_radius,brand_tagline").eq("organization_id", orgId).maybeSingle();
  let logoUrl: string | null = null;
  if (data?.logo_path) {
    const r = await supabase.storage.from("logos").createSignedUrl(data.logo_path, 3600);
    logoUrl = r.data?.signedUrl ?? null;
  }
  return { brand: brandFromSettings(data), logoUrl };
}
