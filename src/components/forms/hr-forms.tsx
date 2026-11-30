"use client";

import { useActionState, useState, useTransition } from "react";
import { cancelLeave, requestLeave, reviewLeave, saveAllowance, saveEmployee, saveLeaveType, setEmployeeActive, setLeaveTypeActive } from "@/server/actions/hr";
import type { FormState } from "@/server/actions/helpers";
import { businessDays, CONTRACTS } from "@/lib/hr/leave";
import { ErrorBox, ghostCls, Input, Select, SubmitButton, Textarea } from "@/components/ui/primitives";

const box = "space-y-4 rounded-xl border border-line bg-white p-5 shadow-sm";
type Opt = { value: string; label: string };

function Msg({ s }: { s: FormState }) {
  return (
    <>
      <ErrorBox>{s.error}</ErrorBox>
      {s.message && <p role="status" className="text-sm text-green-700">{s.message}</p>}
    </>
  );
}

type Emp = Partial<Record<"full_name" | "email" | "phone" | "job_title" | "department" | "contract_type" | "hire_date" | "end_date" | "manager_id" | "profile_id" | "notes", string | null>>;

export function EmployeeForm({ id, employee, managers, profiles }: { id: string | null; employee?: Emp; managers: Opt[]; profiles: Opt[] }) {
  const [state, action] = useActionState<FormState, FormData>(saveEmployee.bind(null, id), {});
  const e = state.fieldErrors ?? {};
  const v = (k: keyof Emp) => employee?.[k] ?? "";
  return (
    <form action={action} className={box}>
      <Msg s={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Nom et prénom" name="full_name" required defaultValue={v("full_name")} error={e.full_name} />
        <Input label="Poste" name="job_title" defaultValue={v("job_title")} error={e.job_title} />
        <Input label="Service / équipe" name="department" defaultValue={v("department")} error={e.department} />
        <Select label="Contrat" name="contract_type" defaultValue={v("contract_type") || "cdi"} options={Object.entries(CONTRACTS).map(([value, label]) => ({ value, label }))} />
        <Input label="Email" name="email" type="email" defaultValue={v("email")} error={e.email} />
        <Input label="Téléphone" name="phone" type="tel" defaultValue={v("phone")} error={e.phone} />
        <Input label="Date d'embauche" name="hire_date" type="date" defaultValue={v("hire_date")} error={e.hire_date} />
        <Input label="Date de fin" name="end_date" type="date" defaultValue={v("end_date")} error={e.end_date} />
        <Select label="Responsable (valide les congés)" name="manager_id" defaultValue={v("manager_id")} placeholder="— Aucun —" options={managers} />
        <Select label="Compte utilisateur lié" name="profile_id" defaultValue={v("profile_id")} placeholder="— Aucun —" options={profiles}
          hint="Nécessaire pour que le salarié puisse poser ses congés." />
      </div>
      <Textarea label="Notes internes" name="notes" defaultValue={v("notes")} error={e.notes} />
      <SubmitButton>Enregistrer</SubmitButton>
    </form>
  );
}

export function ActiveToggle({ id, active, kind }: { id: string; active: boolean; kind: "employee" | "type" }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className={ghostCls}
      onClick={() =>
        start(async () => {
          const r = await (kind === "employee" ? setEmployeeActive : setLeaveTypeActive)(id, !active);
          if (r.error) window.alert(r.error);
        })
      }
    >
      {active ? "Désactiver" : "Réactiver"}
    </button>
  );
}

export function LeaveRequestForm({ employees, types }: { employees: Opt[]; types: Opt[] }) {
  const [state, action] = useActionState<FormState, FormData>(requestLeave, {});
  const [range, setRange] = useState({ start: "", end: "" });
  const e = state.fieldErrors ?? {};
  const days = businessDays(range.start, range.end);
  return (
    <form action={action} className={box}>
      <Msg s={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        {employees.length > 1 ? (
          <Select label="Salarié" name="employee_id" options={employees} />
        ) : (
          <input type="hidden" name="employee_id" value={employees[0]?.value ?? ""} />
        )}
        <Select label="Type de congé" name="leave_type_id" required placeholder="Choisir…" options={types} error={e.leave_type_id} />
        <Input label="Du" name="start_date" type="date" required onChange={(ev) => setRange((r) => ({ ...r, start: ev.target.value }))} error={e.start_date} />
        <Input label="Au (inclus)" name="end_date" type="date" required onChange={(ev) => setRange((r) => ({ ...r, end: ev.target.value }))} error={e.end_date} />
      </div>
      <p className="text-sm text-gray-600">{days > 0 ? `${days} jour${days > 1 ? "s" : ""} ouvré${days > 1 ? "s" : ""} (hors jours fériés)` : "Choisissez la période."}</p>
      <Textarea label="Motif (facultatif)" name="reason" rows={2} error={e.reason} />
      <SubmitButton>Envoyer la demande</SubmitButton>
    </form>
  );
}

export function ReviewButtons({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [comment, setComment] = useState("");
  const [err, setErr] = useState<string>();
  const go = (approve: boolean) =>
    start(async () => {
      const r = await reviewLeave(id, approve, comment);
      if (r.error) setErr(r.error);
    });
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Commentaire" aria-label="Commentaire" className="rounded-lg border border-line px-2 py-1 text-sm" />
        <button type="button" disabled={pending} onClick={() => go(true)} className="rounded-lg bg-solar px-3 py-1 text-sm font-semibold text-white hover:bg-solar-dark disabled:opacity-60">Approuver</button>
        <button type="button" disabled={pending} onClick={() => go(false)} className="rounded-lg border border-red-300 px-3 py-1 text-sm text-red-700 hover:bg-red-50 disabled:opacity-60">Refuser</button>
      </div>
      {err && <p role="alert" className="text-xs text-red-700">{err}</p>}
    </div>
  );
}

export function CancelLeaveButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className="text-sm text-red-700 hover:underline disabled:opacity-60"
      onClick={() => {
        if (!window.confirm("Annuler cette demande ?")) return;
        start(async () => {
          const r = await cancelLeave(id);
          if (r.error) window.alert(r.error);
        });
      }}
    >
      Annuler
    </button>
  );
}

export function LeaveTypeForm({ type }: { type?: { id: string; name: string; color: string; annual_days: number | null } }) {
  const [state, action] = useActionState<FormState, FormData>(saveLeaveType.bind(null, type?.id ?? null), {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-2 rounded-xl border border-line bg-white p-4 shadow-sm">
      <Msg s={state} />
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_6rem_9rem_auto]">
        <Input label="Nom" name="name" required defaultValue={type?.name ?? ""} error={e.name} />
        <Input label="Couleur" name="color" type="color" defaultValue={type?.color ?? "#16a34a"} error={e.color} />
        <Input label="Jours / an" name="annual_days" type="number" step="0.5" min={0} defaultValue={type?.annual_days ?? ""} placeholder="Illimité" error={e.annual_days} />
        <SubmitButton>{type ? "Enregistrer" : "Ajouter"}</SubmitButton>
      </div>
    </form>
  );
}

export function AllowanceForm({ employeeId, types, year }: { employeeId: string; types: Opt[]; year: number }) {
  const [state, action] = useActionState<FormState, FormData>(saveAllowance, {});
  return (
    <form action={action} className={box}>
      <h3 className="text-sm font-semibold">Droits propres à ce salarié</h3>
      <Msg s={state} />
      <input type="hidden" name="employee_id" value={employeeId} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Select label="Type" name="leave_type_id" options={types} />
        <Input label="Année" name="year" type="number" min={2000} max={2100} defaultValue={year} required />
        <Input label="Jours" name="allowance" type="number" step="0.5" min={0} hint="Vide = droit par défaut du type." />
      </div>
      <SubmitButton>Enregistrer</SubmitButton>
    </form>
  );
}
