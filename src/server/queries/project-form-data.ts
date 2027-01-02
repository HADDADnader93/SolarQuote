import type { requireSession } from "@/lib/auth/session";

type Session = Awaited<ReturnType<typeof requireSession>>;

export async function loadProjectFormData({ supabase }: Pick<Session, "supabase">) {
  const [{ data: customers }, { data: members }, { data: catalog }] = await Promise.all([
    supabase.from("customers").select("id, name").order("name"),
    supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name"),
    supabase.from("products").select("id, name, brand, reference, category, power_w, area_m2").in("category", ["Panneaux photovoltaïques", "Onduleurs", "Micro-onduleurs", "Batteries"]).order("name"),
  ]);
  const equipment = (catalog ?? []).map((p) => ({ ...p, power_w: p.power_w == null ? null : Number(p.power_w), area_m2: p.area_m2 == null ? null : Number(p.area_m2) }));
  return { customers: customers ?? [], members: members ?? [], equipment };
}
