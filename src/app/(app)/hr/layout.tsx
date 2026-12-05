import { SubTabs } from "@/components/layout/sub-tabs";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/layout-bits";

export default function HrLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <PageHeader title="Ressources humaines" />
      <Suspense>
        <Tabs />
      </Suspense>
      {children}
    </div>
  );
}

async function Tabs() {
  const { profile } = await requireSession();
  const tabs = [["/hr", "Effectifs"], ["/hr/leave", "Congés"], ...(profile.role === "admin" ? [["/hr/types", "Types de congés"]] : [])];
  return (
<SubTabs tabs={tabs} label="Sections RH" />
  );
}
