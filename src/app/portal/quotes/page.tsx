import Link from "next/link";
import { Suspense } from "react";
import { requirePortal } from "@/lib/auth/portal";
import { formatDate, money } from "@/lib/constants";
import { Empty, PageHeader, Table } from "@/components/ui/layout-bits";
import { StatusBadge } from "@/components/ui/status-badge";
import { portalQuotes } from "@/server/queries/portal";

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Chargement…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const { supabase } = await requirePortal();
  const quotes = await portalQuotes(supabase);
  return (
    <div className="space-y-4">
      <PageHeader title="Mes devis" />
      {!quotes.length ? (
        <Empty>Aucun devis pour le moment.</Empty>
      ) : (
        <Table head={["Référence", "Projet", "Statut", "Valable jusqu'au", "Total TTC"]}>
          {quotes.map((q) => (
            <tr key={q.id}>
              <td className="px-4 py-3"><Link className="font-medium text-solar-dark hover:underline" href={`/portal/quotes/${q.id}`}>{q.reference}</Link></td>
              <td className="px-4 py-3">{q.project_name ?? "—"}</td>
              <td className="px-4 py-3"><StatusBadge status={q.status} /></td>
              <td className="px-4 py-3">{formatDate(q.valid_until)}</td>
              <td className="px-4 py-3">{money(q.total_ttc, q.currency)}</td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
