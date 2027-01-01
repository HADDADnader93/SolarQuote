import Link from "next/link";
import { requireSession } from "@/lib/auth/session";
import { LEAVE_STATUS, type LeaveStatus } from "@/lib/hr/leave";
import { CancelLeaveButton, LeaveRequestForm, ReviewButtons } from "@/components/forms/hr-forms";
import { Card, Empty, Loading, Table } from "@/components/ui/layout-bits";

const fr = (d: string) => new Date(d).toLocaleDateString("fr-FR");

export default function Page() {
  return <Loading><Content /></Loading>;
}

async function Content() {
  const { supabase, profile } = await requireSession();
  const isAdmin = profile.role === "admin";
  const today = new Date().toISOString().slice(0, 10);
  const [{ data: emps }, { data: types }, { data: reqs }, { data: mine }] = await Promise.all([
    supabase.from("employees").select("id, full_name, profile_id").eq("is_active", true).order("full_name"),
    supabase.from("leave_types").select("id, name").eq("is_active", true).order("name"),
    supabase.from("leave_requests").select("id, employee_id, leave_type_id, start_date, end_date, days, status, reason, review_comment").order("start_date", { ascending: false }).limit(200),
    supabase.rpc("my_employee_id", { org: profile.organizationId }),
  ]);
  const myId = mine as string | null;
  const empName = new Map((emps ?? []).map((e) => [e.id, e.full_name]));
  const typeName = new Map((types ?? []).map((t) => [t.id, t.name]));
  const pendingForMe = (reqs ?? []).filter((r) => r.status === "pending" && (isAdmin || r.employee_id !== myId));
  const myReqs = (reqs ?? []).filter((r) => r.employee_id === myId);
  const upcoming = (reqs ?? []).filter((r) => r.status === "approved" && r.end_date >= today).sort((a, b) => a.start_date.localeCompare(b.start_date));
  const formEmployees = isAdmin ? (emps ?? []) : (emps ?? []).filter((e) => e.id === myId);

  return (
    <div className="max-w-4xl space-y-4">
      {!types?.length && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Aucun type de congé configuré.{isAdmin && <> <Link href="/hr/types" className="underline">Les définir</Link>.</>}</p>}
      {formEmployees.length && types?.length ? (
        <LeaveRequestForm employees={formEmployees.map((e) => ({ value: e.id, label: e.full_name }))} types={types.map((t) => ({ value: t.id, label: t.name }))} />
      ) : !myId && !isAdmin ? (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Votre compte n&apos;est lié à aucune fiche salarié : demandez à un administrateur de la créer pour poser des congés.</p>
      ) : null}

      {pendingForMe.length > 0 && (
        <Card title="Demandes à valider">
          <Table head={["Salarié", "Type", "Période", "Jours", "Décision"]}>
            {pendingForMe.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3">{empName.get(r.employee_id)}</td>
                <td className="px-4 py-3">{typeName.get(r.leave_type_id)}</td>
                <td className="px-4 py-3">{fr(r.start_date)} → {fr(r.end_date)}{r.reason && <span className="block text-xs text-slate-500">{r.reason}</span>}</td>
                <td className="px-4 py-3">{r.days}</td>
                <td className="px-4 py-3"><ReviewButtons id={r.id} /></td>
              </tr>
            ))}
          </Table>
        </Card>
      )}

      <Card title="Mes demandes">
        {!myReqs.length ? <Empty>Aucune demande.</Empty> : (
          <Table head={["Type", "Période", "Jours", "Statut", ""]}>
            {myReqs.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3">{typeName.get(r.leave_type_id)}</td>
                <td className="px-4 py-3">{fr(r.start_date)} → {fr(r.end_date)}</td>
                <td className="px-4 py-3">{r.days}</td>
                <td className="px-4 py-3">{LEAVE_STATUS[r.status as LeaveStatus]}{r.review_comment && <span className="block text-xs text-slate-500">{r.review_comment}</span>}</td>
                <td className="px-4 py-3">{(r.status === "pending" || (r.status === "approved" && r.start_date > today)) && <CancelLeaveButton id={r.id} />}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Card title="Absences à venir (approuvées)">
        {!upcoming.length ? <Empty>Aucune absence planifiée.</Empty> : (
          <Table head={["Salarié", "Type", "Période", "Jours"]}>
            {upcoming.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3">{empName.get(r.employee_id)}</td>
                <td className="px-4 py-3">{typeName.get(r.leave_type_id)}</td>
                <td className="px-4 py-3">{fr(r.start_date)} → {fr(r.end_date)}</td>
                <td className="px-4 py-3">{r.days}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
