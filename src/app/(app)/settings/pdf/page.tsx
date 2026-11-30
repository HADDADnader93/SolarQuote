import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { hasFeature } from "@/lib/billing/plans";
import { loadOrgSettings } from "@/server/queries/settings";
import { getSubscription } from "@/server/services/org-context";
import { PdfForm } from "@/components/forms/settings-forms";

export default function Page() {
  return <Suspense><Content /></Suspense>;
}

async function Content() {
  const { supabase, profile } = await requireSession();
  const [{ settings }, sub] = await Promise.all([loadOrgSettings(supabase, profile.organizationId), getSubscription(profile.organizationId)]);
  return <PdfForm s={settings ?? {}} allowed={hasFeature(sub.plan, "custom_pdf_templates")} />;
}
