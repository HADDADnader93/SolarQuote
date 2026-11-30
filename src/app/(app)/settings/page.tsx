import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { loadOrgSettings } from "@/server/queries/settings";
import { CompanyForm, LogoForm } from "@/components/forms/settings-forms";

export default function Page() {
  return <Suspense><Content /></Suspense>;
}

async function Content() {
  const { supabase, profile } = await requireSession();
  const { org, settings } = await loadOrgSettings(supabase, profile.organizationId);
  let logoUrl: string | null = null;
  if (settings?.logo_path) {
    const { data } = await supabase.storage.from("logos").createSignedUrl(settings.logo_path, 3600);
    logoUrl = data?.signedUrl ?? null;
  }
  return (
    <div className="space-y-4">
      <CompanyForm org={org ?? {}} />
      <LogoForm logoUrl={logoUrl} />
    </div>
  );
}
