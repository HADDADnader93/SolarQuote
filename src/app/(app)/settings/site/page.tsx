import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { loadOrgSettings } from "@/server/queries/settings";
import { SiteForm } from "@/components/forms/settings-forms";

export default function Page() {
  return <Suspense><Content /></Suspense>;
}

async function Content() {
  const { supabase, profile } = await requireSession();
  const { settings } = await loadOrgSettings(supabase, profile.organizationId);
  const base = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? "";
  return <SiteForm s={settings ?? {}} publicUrl={settings?.site_slug ? `${base}/s/${settings.site_slug}` : null} />;
}
