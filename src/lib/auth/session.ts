import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "admin" | "commercial" | "technician" | "accountant";

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Administrateur",
  commercial: "Commercial",
  technician: "Technicien",
  accountant: "Comptable",
};

export async function requireSession() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, role, organization_id, organizations(name)")
    .eq("auth_user_id", auth.user.id)
    .eq("is_active", true)
    .order("created_at")
    .limit(1)
    .maybeSingle();

  if (!profile) redirect("/login?error=no-organization");

  const org = profile.organizations as unknown as { name: string } | null;
  return {
    supabase,
    user: auth.user,
    profile: {
      id: profile.id as string,
      fullName: profile.full_name as string,
      role: profile.role as Role,
      organizationId: profile.organization_id as string,
      organizationName: org?.name ?? "",
    },
  };
}

export const canWrite = (role: Role) => role === "admin" || role === "commercial";

export async function requireWriter() {
  const session = await requireSession();
  if (!canWrite(session.profile.role)) {
    throw new Error("Droits insuffisants");
  }
  return session;
}
