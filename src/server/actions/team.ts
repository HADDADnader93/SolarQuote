"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession, type Role } from "@/lib/auth/session";
import { hasFeature } from "@/lib/billing/plans";
import { createAdminClient } from "@/lib/supabase/admin";
import { inviteRedirect, sendAccessLink } from "@/server/services/invites";
import { audit } from "@/server/queries/settings";
import { getSubscription } from "@/server/services/org-context";

type Res = { error?: string; message?: string };
const ROLES = ["admin", "commercial", "technician", "accountant"] as const;

async function adminCtx() {
  const s = await requireSession();
  if (s.profile.role !== ("admin" as Role)) return { error: "Réservé aux administrateurs." } as const;
  const sub = await getSubscription(s.profile.organizationId);
  if (!hasFeature(sub.plan, "multi_user") || !sub.active) return { error: "La gestion d'équipe nécessite la formule Business active." } as const;
  return { s } as const;
}

const inviteSchema = z.object({
  email: z.email("E-mail invalide."),
  full_name: z.string().trim().min(2, "Nom requis.").max(120),
  role: z.enum(ROLES),
});

export async function inviteMember(input: unknown): Promise<Res> {
  const ctx = await adminCtx();
  if ("error" in ctx) return ctx;
  const { s } = ctx;
  const p = inviteSchema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Données invalides." };

  const admin = createAdminClient();
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!site) return { error: "NEXT_PUBLIC_SITE_URL n'est pas configurée." };

  const { data, error } = await admin.auth.admin.inviteUserByEmail(p.data.email, {
    data: { full_name: p.data.full_name },
    redirectTo: inviteRedirect(),
  });
  if (error || !data.user) {
    return { error: /already|registered/i.test(error?.message ?? "") ? "Cette adresse possède déjà un compte." : "Invitation impossible." };
  }
  const { error: pe } = await admin.from("profiles").insert({
    auth_user_id: data.user.id,
    organization_id: s.profile.organizationId,
    full_name: p.data.full_name,
    role: p.data.role,
  });
  if (pe) {
    await admin.auth.admin.deleteUser(data.user.id);
    return { error: "Invitation impossible." };
  }
  await audit(s.supabase, s.profile.organizationId, "team.invited", "profile", null, { email: p.data.email, role: p.data.role });
  revalidatePath("/settings/team");
  return { message: "Invitation envoyée." };
}

async function activeAdminCount(orgId: string) {
  const admin = createAdminClient();
  const { count } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("organization_id", orgId).eq("role", "admin").eq("is_active", true);
  return count ?? 0;
}

async function target(orgId: string, id: string) {
  const { data } = await createAdminClient().from("profiles").select("id, role, is_active, auth_user_id").eq("id", id).eq("organization_id", orgId).maybeSingle();
  return data;
}

export async function resendMemberInvite(profileId: string): Promise<Res> {
  const ctx = await adminCtx();
  if ("error" in ctx) return ctx;
  const t = await target(ctx.s.profile.organizationId, profileId);
  if (!t) return { error: "Membre introuvable." };
  if (!t.is_active) return { error: "Ce membre est désactivé." };
  const r = await sendAccessLink(createAdminClient(), t.auth_user_id);
  return r.error ? r : { message: "Nouveau lien envoyé." };
}

export async function changeMemberRole(profileId: string, role: string): Promise<Res> {
  const ctx = await adminCtx();
  if ("error" in ctx) return ctx;
  const { s } = ctx;
  if (!ROLES.includes(role as never)) return { error: "Rôle invalide." };
  const t = await target(s.profile.organizationId, profileId);
  if (!t) return { error: "Membre introuvable." };
  if (t.id === s.profile.id) return { error: "Vous ne pouvez pas modifier votre propre rôle." };
  if (t.role === "admin" && role !== "admin" && t.is_active && (await activeAdminCount(s.profile.organizationId)) <= 1) {
    return { error: "Il doit rester au moins un administrateur." };
  }
  const { error } = await s.supabase.from("profiles").update({ role }).eq("id", profileId);
  if (error) return { error: "Modification impossible." };
  await audit(s.supabase, s.profile.organizationId, "team.role_changed", "profile", profileId, { role });
  revalidatePath("/settings/team");
  return {};
}

export async function setMemberActive(profileId: string, active: boolean): Promise<Res> {
  const ctx = await adminCtx();
  if ("error" in ctx) return ctx;
  const { s } = ctx;
  const t = await target(s.profile.organizationId, profileId);
  if (!t) return { error: "Membre introuvable." };
  if (t.id === s.profile.id) return { error: "Vous ne pouvez pas vous désactiver vous-même." };
  if (!active && t.role === "admin" && (await activeAdminCount(s.profile.organizationId)) <= 1) {
    return { error: "Il doit rester au moins un administrateur actif." };
  }
  const { error } = await s.supabase.from("profiles").update({ is_active: active }).eq("id", profileId);
  if (error) return { error: "Modification impossible." };
  await audit(s.supabase, s.profile.organizationId, active ? "team.activated" : "team.deactivated", "profile", profileId);
  revalidatePath("/settings/team");
  return {};
}
