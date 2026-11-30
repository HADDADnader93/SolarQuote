import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/layout-bits";

const TABS = [
  ["/settings", "Entreprise"],
  ["/settings/quotes", "Devis"],
  ["/settings/branding", "Apparence"],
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
          <nav className="flex flex-wrap gap-2 text-sm" aria-label="Sections">
            {TABS.map(([href, label]) => (
              <Link key={href} href={href} className="rounded-full border border-line bg-white px-3 py-1 hover:bg-gray-50">{label}</Link>
            ))}
          </nav>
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
