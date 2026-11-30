import type { requireSession } from "@/lib/auth/session";

type Session = Awaited<ReturnType<typeof requireSession>>;

export async function loadProjectFormData({ supabase }: Pick<Session, "supabase">) {
  const [{ data: customers }, { data: members }] = await Promise.all([
    supabase.from("customers").select("id, name").order("name"),
    supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name"),
  ]);
  return { customers: customers ?? [], members: members ?? [] };
}
