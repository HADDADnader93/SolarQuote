import { SubTabs } from "@/components/layout/sub-tabs";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/layout-bits";

const TABS = [
  ["/settings", "Entreprise"],
  ["/settings/quotes", "Devis"],
  ["/settings/branding", "Apparence"],
  ["/settings/site", "Site web"],
  ["/settings/pdf", "PDF"],
  ["/settings/templates", "Raccordement"],
  ["/settings/team", "Équipe"],
] as const;

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <PageHeader title="Paramètres" />
      <Suspense>
        <Guard>
          <SubTabs tabs={TABS.map((t) => [...t])} label="Sections" />
          <div className="max-w-4xl">{children}</div>
        </Guard>
      </Suspense>
    </div>
  );
}

async function Guard({ children }: { children: React.ReactNode }) {
  const { profile } = await requireSession();
  if (profile.role !== "admin") redirect("/dashboard");
  return <>{children}</>;
}
