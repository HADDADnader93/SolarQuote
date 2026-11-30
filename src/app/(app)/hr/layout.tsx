import Link from "next/link";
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
    <nav className="flex flex-wrap gap-2 text-sm" aria-label="Sections RH">
      {tabs.map(([href, label]) => (
        <Link key={href} href={href} className="rounded-full border border-line bg-white px-3 py-1 hover:bg-gray-50">{label}</Link>
      ))}
    </nav>
  );
}
