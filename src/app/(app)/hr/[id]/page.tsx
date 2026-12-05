import Link from "next/link";
import { Pencil } from "lucide-react";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { computeBalance, CONTRACTS, LEAVE_STATUS, type Contract, type LeaveStatus } from "@/lib/hr/leave";
import { deleteEmployee } from "@/server/actions/hr";
import { ActiveToggle, AllowanceForm } from "@/components/forms/hr-forms";
import { Card, Dl, Empty, Loading, Table } from "@/components/ui/layout-bits";
import { DeleteForm, ghostCls } from "@/components/ui/primitives";

const fr = (d: string) => new Date(d).toLocaleDateString("fr-FR");

export default function Page(props: PageProps<"/hr/[id]">) {
  return <Loading><Content params={props.params} /></Loading>;
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireSession();
  const { data: e } = await supabase.from("employees").select("*").eq("id", id).maybeSingle();
  if (!e) notFound();
  const isAdmin = profile.role === "admin";
  const year = new Date().getFullYear();
  const [{ data: types }, { data: reqs }, { data: bal }, { data: mgr }] = await Promise.all([
    supabase.from("leave_types").select("id, name, annual_days, is_active").order("name"),
    supabase.from("leave_requests").select("id, leave_type_id, start_date, end_date, days, status").eq("employee_id", id).order("start_date", { ascending: false }),
    supabase.from("leave_balances").select("leave_type_id, allowance").eq("employee_id", id).eq("year", year),
    e.manager_id ? supabase.from("employees").select("full_name").eq("id", e.manager_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  // Sans droit de lecture (non admin / non responsable), la liste de demandes est vide.
  const thisYear = (reqs ?? []).filter((r) => new Date(r.start_date).getFullYear() === year);
  const typeName = new Map((types ?? []).map((t) => [t.id, t.name]));

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{e.full_name}{!e.is_active && <span className="ml-2 text-sm font-normal text-gray-500">(inactif)</span>}</h2>
        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <Link href={`/hr/${id}/edit`} className={ghostCls}><Pencil className="h-4 w-4" aria-hidden />Modifier</Link>
            <ActiveToggle id={id} active={e.is_active} kind="employee" />
            <DeleteForm action={deleteEmployee.bind(null, id)} confirm="Supprimer ce salarié et ses demandes de congés ?" />
          </div>
        )}
      </div>
      <Card>
        <Dl items={[
          ["Poste", e.job_title ?? "—"], ["Service", e.department ?? "—"], ["Contrat", CONTRACTS[e.contract_type as Contract]],
          ["Responsable", mgr?.full_name ?? "—"], ["Embauche", e.hire_date ? fr(e.hire_date) : "—"], ["Fin", e.end_date ? fr(e.end_date) : "—"],
          ["Email", e.email ?? "—"], ["Téléphone", e.phone ?? "—"],
        ]} />
        {e.notes && <p className="mt-3 whitespace-pre-line text-sm text-gray-600">{e.notes}</p>}
      </Card>
      <Card title={`Soldes de congés ${year}`}>
        <Table head={["Type", "Droit", "Pris", "En attente", "Restant"]}>
          {(types ?? []).filter((t) => t.is_active).map((t) => {
            const own = bal?.find((b) => b.leave_type_id === t.id)?.allowance;
            const b = computeBalance(own != null ? Number(own) : t.annual_days != null ? Number(t.annual_days) : null, thisYear.filter((r) => r.leave_type_id === t.id));
            return (
              <tr key={t.id}>
                <td className="px-4 py-3">{t.name}</td>
                <td className="px-4 py-3">{b.allowance ?? "Illimité"}</td>
                <td className="px-4 py-3">{b.used}</td>
                <td className="px-4 py-3">{b.pending}</td>
                <td className="px-4 py-3 font-medium">{b.remaining ?? "—"}</td>
              </tr>
            );
          })}
        </Table>
      </Card>
      {isAdmin && <AllowanceForm employeeId={id} year={year} types={(types ?? []).filter((t) => t.is_active).map((t) => ({ value: t.id, label: t.name }))} />}
      <Card title="Historique des congés">
        {!reqs?.length ? <Empty>Aucune demande.</Empty> : (
          <Table head={["Type", "Du", "Au", "Jours", "Statut"]}>
            {reqs.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3">{typeName.get(r.leave_type_id)}</td>
                <td className="px-4 py-3">{fr(r.start_date)}</td>
                <td className="px-4 py-3">{fr(r.end_date)}</td>
                <td className="px-4 py-3">{r.days}</td>
                <td className="px-4 py-3">{LEAVE_STATUS[r.status as LeaveStatus]}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
