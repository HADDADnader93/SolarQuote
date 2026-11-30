import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { loadOrgSettings } from "@/server/queries/settings";
import { QuoteSettingsForm } from "@/components/forms/settings-forms";

export default function Page() {
  return <Suspense><Content /></Suspense>;
}

async function Content() {
  const { supabase, profile } = await requireSession();
  const { settings } = await loadOrgSettings(supabase, profile.organizationId);
  return <QuoteSettingsForm s={settings ?? {}} />;
}
