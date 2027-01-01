import { Suspense } from "react";
import { requirePortal } from "@/lib/auth/portal";
import { KINDS, STATUSES, ticketRef } from "@/lib/service/tickets";
import { fmtDate } from "@/lib/service/tickets";
import { Empty, PageHeader, Table } from "@/components/ui/layout-bits";
import { LinkButton } from "@/components/ui/primitives";
import { TicketStatusPill } from "@/components/ui/status-badge";
import { portalTickets } from "@/server/queries/portal";
import Link from "next/link";

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Chargement…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const { supabase } = await requirePortal();
  const tickets = await portalTickets(supabase);
  return (
    <div className="space-y-4">
      <PageHeader title="Assistance" subtitle="Signalez un incident ou posez une question" actions={<LinkButton href="/portal/tickets/new">Nouvelle demande</LinkButton>} />
      {!tickets.length ? (
        <Empty>Aucune demande pour le moment.</Empty>
      ) : (
        <Table head={["Réf.", "Objet", "Type", "Statut", "Ouverte le"]}>
          {tickets.map((t) => (
            <tr key={t.id}>
              <td className="px-4 py-3 font-mono text-xs">{ticketRef(t.ticket_number)}</td>
              <td className="px-4 py-3"><Link className="font-medium text-solar-dark hover:underline" href={`/portal/tickets/${t.id}`}>{t.title}</Link></td>
              <td className="px-4 py-3">{KINDS[t.kind as keyof typeof KINDS] ?? t.kind}</td>
              <td className="px-4 py-3"><TicketStatusPill status={t.status} label={STATUSES[t.status as keyof typeof STATUSES] ?? t.status} /></td>
              <td className="px-4 py-3">{fmtDate(t.created_at)}</td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
