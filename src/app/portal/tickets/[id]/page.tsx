import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requirePortal } from "@/lib/auth/portal";
import { fmtDateTime, INTERVENTION_STATUS, KINDS, STATUSES, ticketRef } from "@/lib/service/tickets";
import { Card, Dl, Empty, PageHeader } from "@/components/ui/layout-bits";
import { PortalCommentForm } from "@/components/forms/portal-forms";
import { TicketStatusPill } from "@/components/ui/status-badge";
import { portalTicket } from "@/server/queries/portal";

export default function Page(props: PageProps<"/portal/tickets/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Chargement…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await requirePortal();
  const t = await portalTicket(supabase, id);
  if (!t) notFound();

  return (
    <div className="space-y-4">
      <PageHeader title={t.title} subtitle={`${ticketRef(t.ticket_number)} · ${KINDS[t.kind as keyof typeof KINDS] ?? t.kind}`} />
      <Card>
        <Dl
          items={[
            ["Statut", <TicketStatusPill key="s" status={t.status} label={STATUSES[t.status as keyof typeof STATUSES] ?? t.status} />],
            ["Ouverte le", fmtDateTime(t.created_at)],
            ["Projet", t.project_name],
            ["Résolue le", t.resolved_at ? fmtDateTime(t.resolved_at) : null],
          ]}
        />
        {t.description && <p className="mt-4 whitespace-pre-line text-sm">{t.description}</p>}
      </Card>

      {t.interventions.length > 0 && (
        <Card title="Interventions">
          <ul className="space-y-1 text-sm">
            {t.interventions.map((i) => (
              <li key={i.id}>{fmtDateTime(i.scheduled_at)} · {INTERVENTION_STATUS[i.status as keyof typeof INTERVENTION_STATUS] ?? i.status}</li>
            ))}
          </ul>
        </Card>
      )}

      <Card title="Échanges">
        {!t.comments.length ? <Empty>Aucun message.</Empty> : (
          <ul className="space-y-3">
            {t.comments.map((c) => (
              <li key={c.id} className={`rounded-2xl p-3 text-sm ${c.from_customer ? "ml-8 rounded-tr-sm bg-solar-soft" : "mr-8 rounded-tl-sm bg-gray-100"}`}>
                <p className="text-xs text-slate-500">{c.from_customer ? "Vous" : "Support"} · {fmtDateTime(c.created_at)}</p>
                <p className="mt-1 whitespace-pre-line">{c.body}</p>
              </li>
            ))}
          </ul>
        )}
        {t.status !== "closed" && <div className="mt-4 border-t border-line pt-4"><PortalCommentForm ticketId={t.id} /></div>}
      </Card>
    </div>
  );
}
