import { Suspense } from "react";
import { headers } from "next/headers";
import { requireSession } from "@/lib/auth/session";
import { loadOrgSettings } from "@/server/queries/settings";
import { SiteForm } from "@/components/forms/settings-forms";

export default function Page() {
  return <Suspense><Content /></Suspense>;
}

async function Content() {
  const { supabase, profile } = await requireSession();
  const { settings } = await loadOrgSettings(supabase, profile.organizationId);
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  const env = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  // L'adresse réelle de la requête prime si la variable est absente ou pointe vers localhost.
  const base = env && !/localhost|127\.0\.0\.1/.test(env) ? env : host ? `${proto}://${host}` : (env ?? "");
  return <SiteForm s={settings ?? {}} publicUrl={settings?.site_slug ? `${base}/s/${settings.site_slug}` : null} />;
}
