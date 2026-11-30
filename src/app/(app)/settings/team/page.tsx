import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { hasFeature } from "@/lib/billing/plans";
import { getSubscription } from "@/server/services/org-context";
import { TeamManager } from "@/components/forms/team-manager";

export default function Page() {
  return <Suspense><Content /></Suspense>;
}

async function Content() {
  const { supabase, profile } = await requireSession();
  const [{ data }, sub] = await Promise.all([
    supabase.from("profiles").select("id, full_name, role, is_active").eq("organization_id", profile.organizationId).order("created_at"),
    getSubscription(profile.organizationId),
  ]);
  return <TeamManager members={(data ?? []) as never} selfId={profile.id} allowed={hasFeature(sub.plan, "multi_user") && sub.active} />;
}
