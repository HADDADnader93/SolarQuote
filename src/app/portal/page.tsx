import Link from "next/link";
import { Suspense } from "react";
import { requirePortal } from "@/lib/auth/portal";
import { money } from "@/lib/constants";
import { Card, Empty, PageHeader } from "@/components/ui/layout-bits";
import { StatusBadge } from "@/components/ui/status-badge";
import { portalQuotes } from "@/server/queries/portal";

export default function PortalHome() {
  return (
    <Suspense fallback={<p className="text-sm text-gray-500">Chargement…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const { supabase, overview } = await requirePortal();
  const quotes = (await portalQuotes(supabase)).filter((q) => q.status === "sent" || q.status === "viewed");
  const stats = [
    { label: "Devis à examiner", value: overview.quotes_to_answer, href: "/portal/quotes" },
    { label: "Projets", value: overview.projects, href: "/portal/projects" },
    { label: "Demandes d'assistance en cours", value: overview.open_tickets, href: "/portal/tickets" },
  ];
  return (
    <div className="space-y-4">
      <PageHeader title={`Bonjour, ${overview.customer_name}`} subtitle={`Votre espace client ${overview.organization_name}`} />
      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="rounded-xl border border-line bg-white p-5 shadow-sm hover:border-solar">
            <p className="text-3xl font-semibold text-solar-dark">{s.value}</p>
            <p className="text-sm text-gray-600">{s.label}</p>
          </Link>
        ))}
      </div>
      <Card title="Devis en attente de votre réponse">
        {!quotes.length ? (
          <Empty>Aucun devis en attente.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {quotes.map((q) => (
              <li key={q.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <Link href={`/portal/quotes/${q.id}`} className="font-medium text-solar-dark hover:underline">{q.reference}</Link>
                  <p className="text-xs text-gray-500">{q.project_name}</p>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <span>{money(q.total_ttc, q.currency)} TTC</span>
                  <StatusBadge status={q.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
