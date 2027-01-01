import { Suspense } from "react";
import { PortalNav } from "@/components/layout/portal-nav";
import { requirePortal } from "@/lib/auth/portal";
import { brandCss } from "@/lib/brand/theme";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadBrand } from "@/server/queries/brand";

async function Shell({ children }: { children: React.ReactNode }) {
  const { overview } = await requirePortal();
  // Le client n'a pas accès aux réglages de l'entreprise : on lit la marque côté serveur, pour son entreprise uniquement.
  const { brand, logoUrl } = await loadBrand(createAdminClient(), overview.organization_id);
  const name = brand.name ?? overview.organization_name;
  return (
    <>
      <style>{brandCss(brand)}</style>
      <div className="min-h-screen bg-gray-50">
        <PortalNav brand={{ name, logoUrl, tagline: brand.tagline }} customer={overview.customer_name} />
        <main className="mx-auto max-w-5xl p-4 lg:py-8">{children}</main>
      </div>
    </>
  );
}

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Chargement…</p>}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
