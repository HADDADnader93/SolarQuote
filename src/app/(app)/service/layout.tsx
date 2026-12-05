import Link from "next/link";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { SubTabs } from "@/components/layout/sub-tabs";
import { PageHeader } from "@/components/ui/layout-bits";

export default function ServiceLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <PageHeader title="Service après-vente" />
      <Suspense>
        <Tabs />
      </Suspense>
      {children}
    </div>
  );
}

async function Tabs() {
  const { profile } = await requireSession();
  const tabs: string[][] = [
    ["/service", "Tickets"],
    ...(profile.role === "accountant" ? [] : [["/service/new", "Nouveau ticket"]]),
    ...(profile.role === "admin" ? [["/service/settings", "Délais cibles"]] : []),
  ];
  return <SubTabs tabs={tabs} label="Sections SAV" />;
}
