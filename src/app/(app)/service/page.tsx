import Link from "next/link";
import { requireSession } from "@/lib/auth/session";
import { avgResolutionHours, fmtDateTime, isFinal, isOverdue, KINDS, PRIORITIES, STATUSES, ticketRef, type Kind, type Priority, type Status } from "@/lib/service/tickets";
import { loadPeople } from "@/server/queries/service";
import { Card, Empty, Loading, Table } from "@/components/ui/layout-bits";
import { ChartRow, count, Donut, StatGrid, BarList } from "@/components/ui/stats";

const PRIO_CLS: Record<Priority, string> = { low: "bg-gray-100 text-gray-700", normal: "bg-blue-100 text-blue-800", high: "bg-amber-100 text-amber-800", urgent: "bg-red-100 text-red-800" };

export default function Page(props: PageProps<"/service">) {
  return <Loading><Content searchParams={props.searchParams} /></Loading>;
}

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const { supabase, profile } = await requireSession();
  const [{ data, error }, people] = await Promise.all([
    supabase.from("service_tickets").select("id, ticket_number, title, kind, priority, status, assigned_to, due_at, created_at, resolved_at, customers(name)").order("created_at", { ascending: false }).limit(500),
    loadPeople(supabase),
  ]);
  if (error) return <p role="alert" className="text-sm text-red-700">Chargement impossible.</p>;
  const all = (data ?? []) as unknown as {
    id: string; ticket_number: number; title: string; kind: Kind; priority: Priority; status: Status;
    assigned_to: string | null; due_at: string | null; created_at: string; resolved_at: string | null; customers: { name: string } | null;
  }[];
  const who = new Map(people.map((p) => [p.value, p.label.replace(" · technicien", "")]));
  const open = all.filter((t) => !isFinal(t.status));
  const overdue = open.filter((t) => isOverdue(t));
  const urgent = open.filter((t) => t.priority === "urgent");
  const avg = avgResolutionHours(all);

  const status = one("status") || "active";
  const prio = one("priority");
  const assignee = one("assignee");
  const rows = all.filter((t) =>
    (status === "all" || (status === "active" ? !isFinal(t.status) : t.status === status)) &&
    (!prio || t.priority === prio) &&
    (!assignee || (assignee === "me" ? t.assigned_to === profile.id : assignee === "none" ? !t.assigned_to : t.assigned_to === assignee)),
  );
  const load = people.map((p) => ({ ...p, n: open.filter((t) => t.assigned_to === p.value).length, late: overdue.filter((t) => t.assigned_to === p.value).length })).filter((p) => p.n > 0);
  const unassigned = open.filter((t) => !t.assigned_to).length;
  const sel = "rounded-lg border border-line bg-white px-3 py-2 text-sm shadow-sm focus:border-solar focus:outline-none focus:ring-2 focus:ring-solar/25";

  return (
    <div className="space-y-6">
      <StatGrid items={[
        { label: "Tickets ouverts", value: open.length, tone: "blue" },
        { label: "En retard", value: overdue.length, tone: overdue.length ? "red" : "green" },
        { label: "Urgents ouverts", value: urgent.length, tone: urgent.length ? "amber" : "green" },
        { label: "Délai moyen de résolution", value: avg == null ? "—" : `${avg} h`, tone: "gray" },
      ]} />
      <ChartRow>
        <Donut title="Tickets par statut" centerLabel="tickets" data={count(all, (t) => t.status, STATUSES)} />
        <BarList title="Tickets ouverts par priorité" data={count(open, (t) => t.priority, PRIORITIES)} />
      </ChartRow>

      <Card title="Charge par technicien (tickets ouverts)">
        {!load.length && !unassigned ? <Empty>Aucun ticket ouvert.</Empty> : (
          <Table head={["Collaborateur", "Ouverts", "En retard"]}>
            {load.map((p) => (
              <tr key={p.value}><td className="px-4 py-3">{p.label.replace(" · technicien", "")}</td><td className="px-4 py-3">{p.n}</td><td className="px-4 py-3">{p.late}</td></tr>
            ))}
            {unassigned > 0 && <tr><td className="px-4 py-3 italic">Non assignés</td><td className="px-4 py-3">{unassigned}</td><td className="px-4 py-3">{overdue.filter((t) => !t.assigned_to).length}</td></tr>}
          </Table>
        )}
      </Card>

      <form className="flex flex-wrap gap-2" aria-label="Filtres">
        <select name="status" defaultValue={status} className={sel} aria-label="Statut">
          <option value="active">Actifs</option><option value="all">Tous</option>
          {Object.entries(STATUSES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select name="priority" defaultValue={prio} className={sel} aria-label="Priorité">
          <option value="">Toutes priorités</option>
          {Object.entries(PRIORITIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select name="assignee" defaultValue={assignee} className={sel} aria-label="Assigné">
          <option value="">Tous</option><option value="me">Mes tickets</option><option value="none">Non assignés</option>
          {people.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
        <button className="rounded-lg border border-line bg-white px-4 text-sm">Filtrer</button>
      </form>

      {!rows.length ? <Empty>Aucun ticket.</Empty> : (
        <Table head={["Réf.", "Titre", "Client", "Type", "Priorité", "Statut", "Assigné", "Échéance"]}>
          {rows.map((t) => (
            <tr key={t.id}>
              <td className="px-4 py-3 font-mono text-xs">{ticketRef(t.ticket_number)}</td>
              <td className="px-4 py-3 font-medium"><Link href={`/service/${t.id}`} className="text-solar-dark hover:underline">{t.title}</Link></td>
              <td className="px-4 py-3">{t.customers?.name ?? "—"}</td>
              <td className="px-4 py-3">{KINDS[t.kind]}</td>
              <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-xs ${PRIO_CLS[t.priority]}`}>{PRIORITIES[t.priority]}</span></td>
              <td className="px-4 py-3">{STATUSES[t.status]}</td>
              <td className="px-4 py-3">{t.assigned_to ? who.get(t.assigned_to) ?? "—" : "—"}</td>
              <td className={`px-4 py-3 ${isOverdue(t) ? "font-medium text-red-700" : ""}`}>{t.due_at ? fmtDateTime(t.due_at) : "—"}{isOverdue(t) && " ⚠"}</td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
