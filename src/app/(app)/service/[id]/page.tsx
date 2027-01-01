import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession, canWrite } from "@/lib/auth/session";
import { EVENT_LABELS, fmtDateTime, INTERVENTION_STATUS, isOverdue, KINDS, PRIORITIES, STATUSES, ticketRef, type Kind, type Priority, type Status } from "@/lib/service/tickets";
import { deleteTicket } from "@/server/actions/service";
import { loadPeople } from "@/server/queries/service";
import { CommentForm, InterventionActions, InterventionForm, ManageForm, StatusControl } from "@/components/forms/service-forms";
import { Card, Dl, Empty, Loading } from "@/components/ui/layout-bits";
import { DeleteForm } from "@/components/ui/primitives";
import { PriorityPill, TicketStatusPill } from "@/components/ui/status-badge";

export default function Page(props: PageProps<"/service/[id]">) {
  return <Loading><Content params={props.params} /></Loading>;
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireSession();
  const { data: t } = await supabase
    .from("service_tickets")
    .select("*, customers(id, name), projects(id, name)")
    .eq("id", id)
    .maybeSingle();
  if (!t) notFound();
  const [people, { data: comments }, { data: interventions }, { data: events }] = await Promise.all([
    loadPeople(supabase),
    supabase.from("ticket_comments").select("id, author_id, body, created_at, visible_to_customer, from_customer").eq("ticket_id", id).order("created_at"),
    supabase.from("interventions").select("id, technician_id, scheduled_at, duration_minutes, status, report").eq("ticket_id", id).order("scheduled_at"),
    supabase.from("ticket_events").select("id, actor_id, event, detail, created_at").eq("ticket_id", id).order("created_at"),
  ]);
  const who = (pid: string | null) => (pid ? people.find((p) => p.value === pid)?.label.replace(" · technicien", "") ?? "Ancien membre" : "—");
  const manager = canWrite(profile.role);
  const isAdmin = profile.role === "admin";
  const canStatus = manager || (profile.role === "technician" && t.assigned_to === profile.id);
  const canReport = profile.role !== "accountant";
  const customer = t.customers as { id: string; name: string } | null;
  const project = t.projects as { id: string; name: string } | null;

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-mono text-xs text-slate-500">{ticketRef(t.ticket_number)}</p>
          <h2 className="text-xl font-semibold tracking-tight">{t.title}</h2>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <TicketStatusPill status={t.status} label={STATUSES[t.status as Status]} />
            <PriorityPill priority={t.priority} label={PRIORITIES[t.priority as Priority]} />
            {isOverdue(t) && <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-medium text-white">En retard</span>}
            {t.opened_by_customer && <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 ring-1 ring-blue-200">Demande client (portail)</span>}
          </div>
        </div>
        {isAdmin && <DeleteForm action={deleteTicket.bind(null, id)} confirm="Supprimer définitivement ce ticket ?" />}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <Dl items={[
              ["Client", customer ? <Link key="c" href={`/customers/${customer.id}`} className="text-solar-dark hover:underline">{customer.name}</Link> : "—"],
              ["Projet", project ? <Link key="p" href={`/projects/${project.id}`} className="text-solar-dark hover:underline">{project.name}</Link> : "—"],
              ["Type", KINDS[t.kind as Kind]], ["Priorité", PRIORITIES[t.priority as Priority]],
              ["Assigné à", who(t.assigned_to)], ["Créé le", fmtDateTime(t.created_at)],
              ["Échéance", t.due_at ? <span key="d" className={isOverdue(t) ? "font-medium text-red-700" : ""}>{fmtDateTime(t.due_at)}{isOverdue(t) && " (en retard)"}</span> : "—"],
              ["Résolu le", t.resolved_at ? fmtDateTime(t.resolved_at) : "—"],
            ]} />
            {t.description && <p className="mt-3 whitespace-pre-line text-sm text-slate-700">{t.description}</p>}
          </Card>

          <Card title="Interventions">
            {!interventions?.length ? <Empty>Aucune intervention planifiée.</Empty> : (
              <ul className="space-y-3">
                {interventions.map((i) => (
                  <li key={i.id} className="rounded-lg border border-line p-3 text-sm">
                    <p className="font-medium">{fmtDateTime(i.scheduled_at)} · {who(i.technician_id)} · {INTERVENTION_STATUS[i.status as keyof typeof INTERVENTION_STATUS]}{i.duration_minutes ? ` · ${i.duration_minutes} min` : ""}</p>
                    {i.report && <p className="mt-1 whitespace-pre-line text-slate-600">{i.report}</p>}
                    {i.status === "planned" && (manager || (profile.role === "technician" && i.technician_id === profile.id)) && (
                      <div className="mt-2"><InterventionActions id={i.id} ticketId={id} minutes={i.duration_minutes} /></div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {canReport && <div className="mt-4 border-t border-line pt-4"><InterventionForm ticketId={id} people={profile.role === "technician" ? people.filter((p) => p.value === profile.id) : people} /></div>}
          </Card>

          <Card title="Discussion">
            {!comments?.length ? <Empty>Aucun commentaire.</Empty> : (
              <ul className="space-y-3">
                {comments.map((c) => (
                  <li key={c.id} className={`rounded-2xl p-3 text-sm ${c.from_customer ? "mr-8 rounded-tl-sm bg-solar-soft" : c.visible_to_customer ? "ml-8 rounded-tr-sm bg-blue-50" : "ml-8 rounded-tr-sm bg-gray-100"}`}>
                    <p className="text-xs text-slate-500">
                      {c.from_customer ? "Client (portail)" : who(c.author_id)} · {fmtDateTime(c.created_at)}
                      {!c.from_customer && <span className={`ml-2 rounded-full px-2 py-0.5 ${c.visible_to_customer ? "bg-blue-100 text-blue-800" : "bg-gray-200 text-slate-700"}`}>{c.visible_to_customer ? "Visible par le client" : "Interne"}</span>}
                    </p>
                    <p className="mt-1 whitespace-pre-line">{c.body}</p>
                  </li>
                ))}
              </ul>
            )}
            {canReport && <div className="mt-4 border-t border-line pt-4"><CommentForm ticketId={id} /></div>}
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Traitement">
            <div className="space-y-4">
              {canStatus ? <StatusControl id={id} status={t.status} /> : <p className="text-sm">Statut : {STATUSES[t.status as Status]}</p>}
              {manager && <ManageForm id={id} priority={t.priority} assignedTo={t.assigned_to} people={people} />}
            </div>
          </Card>
          <Card title="Historique">
            <ul className="relative space-y-3 border-l-2 border-line pl-4 text-sm">
              {(events ?? []).map((e) => (
                <li key={e.id} className="relative"><span className="absolute -left-[1.4rem] top-1.5 h-2.5 w-2.5 rounded-full bg-solar ring-2 ring-white" />
                  <p>{EVENT_LABELS({ event: e.event, detail: e.detail }, who)}</p>
                  <p className="text-xs text-slate-500">{who(e.actor_id)} · {fmtDateTime(e.created_at)}</p>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
