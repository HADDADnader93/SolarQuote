import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { hasFeature } from "@/lib/billing/plans";
import { getSubscription } from "@/server/services/org-context";
import { TemplateManager } from "@/components/forms/settings-forms";

export default function Page() {
  return <Suspense><Content /></Suspense>;
}

async function Content() {
  const { supabase, profile } = await requireSession();
  const [{ data }, sub] = await Promise.all([
    supabase.from("cost_templates").select("id, name, connection_type, lines").order("name"),
    getSubscription(profile.organizationId),
  ]);
  return <TemplateManager templates={(data ?? []) as never} allowed={hasFeature(sub.plan, "advanced_connection_costs")} />;
}
