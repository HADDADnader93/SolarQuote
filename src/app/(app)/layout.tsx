import { Suspense } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { brandCss } from "@/lib/brand/theme";
import { loadBrand } from "@/server/queries/brand";
import { requireSession, ROLE_LABELS } from "@/lib/auth/session";

async function Shell({ children }: { children: React.ReactNode }) {
  const { profile, supabase } = await requireSession();
  const { brand, logoUrl } = await loadBrand(supabase, profile.organizationId);
  return (
    <>
    <style>{brandCss(brand)}</style>
    <AppShell
      brand={{ name: brand.name ?? "SolarQuote", logoUrl, tagline: brand.tagline }}
      user={{ name: profile.fullName, role: ROLE_LABELS[profile.role], roleCode: profile.role, organization: profile.organizationName }}
    >
      {children}
    </AppShell>
    </>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Chargement…</p>}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
