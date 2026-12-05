"use client";

import { Combobox } from "@/components/ui/combobox";
import { useActionState, useState, useTransition } from "react";
import { addComment, addIntervention, closeIntervention, createTicket, manageTicket, saveSla, setTicketStatus } from "@/server/actions/service";
import type { FormState } from "@/server/actions/helpers";
import { PRIORITIES, STATUSES } from "@/lib/service/tickets";
import { ErrorBox, ghostCls, Input, Select, SubmitButton, Textarea } from "@/components/ui/primitives";

const box = "space-y-4 rounded-xl border border-line bg-white p-5 shadow-sm";
type Opt = { value: string; label: string };
const entries = (o: Record<string, string>) => Object.entries(o).map(([value, label]) => ({ value, label }));

function Msg({ s }: { s: FormState }) {
  return (
    <>
      <ErrorBox>{s.error}</ErrorBox>
      {s.message && <p role="status" className="text-sm text-green-700">{s.message}</p>}
    </>
  );
}

export function TicketForm({ customers, projects, people, defaultCustomer }: { customers: Opt[]; projects: (Opt & { customer: string })[]; people: Opt[]; defaultCustomer?: string }) {
  const [state, action] = useActionState<FormState, FormData>(createTicket, {});
  const [customer, setCustomer] = useState(defaultCustomer ?? "");
  const e = state.fieldErrors ?? {};
  const customerProjects = projects.filter((p) => p.customer === customer);
  const [project, setProject] = useState("");
  // Un seul projet : sélectionné d'office ; sinon on garde le choix tant qu'il appartient au client.
  const projectValue = customerProjects.some((p) => p.value === project) ? project : customerProjects.length === 1 ? customerProjects[0].value : "";
  return (
    <form action={action} className="space-y-5">
      <Msg s={state} />

      <FormSection n={1} title="Qui est concerné ?" sub="Recherchez le client ; son projet est proposé automatiquement">
        <div className="grid gap-4 sm:grid-cols-2">
          <Combobox label="Client" name="customer_id" required value={customer} onChange={setCustomer} placeholder="Rechercher un client…" options={customers} error={e.customer_id} />
          <Select
            label="Projet concerné (facultatif)"
            name="project_id"
            value={projectValue}
            onChange={(ev) => setProject(ev.target.value)}
            placeholder={!customer ? "Choisissez d'abord un client" : customerProjects.length ? "— Aucun —" : "Aucun projet pour ce client"}
            disabled={!customerProjects.length}
            hint={customer && !customerProjects.length ? "Ce client n'a pas encore de projet : créez-en un dans l'onglet Projets." : undefined}
            options={customerProjects}
          />
        </div>
      </FormSection>

      <FormSection n={2} title="De quoi s'agit-il ?" sub="Choisissez le type de demande et décrivez-la">
        <div className="space-y-4">
          <ChoiceCards name="kind" defaultValue="incident" items={[
            { value: "incident", label: "Incident", hint: "Panne, dysfonctionnement", icon: "⚠️" },
            { value: "maintenance", label: "Maintenance", hint: "Entretien, contrôle", icon: "🔧" },
            { value: "warranty", label: "Garantie", hint: "Prise en charge SAV", icon: "🛡️" },
            { value: "question", label: "Question", hint: "Information, conseil", icon: "💬" },
          ]} />
          <Input label="Titre" name="title" required maxLength={200} placeholder="Ex. : Onduleur en défaut depuis ce matin" error={e.title} />
          <Textarea label="Description" name="description" rows={4} placeholder="Symptômes, date d'apparition, accès au site…" error={e.description} />
        </div>
      </FormSection>

      <section className="flex flex-wrap items-end gap-x-6 gap-y-3 rounded-2xl border border-line bg-white p-4 shadow-sm">
        <fieldset>
          <legend className="mb-1 text-sm font-medium text-gray-700">Priorité</legend>
          <div className="inline-flex rounded-lg border border-line bg-gray-50 p-0.5" role="radiogroup">
            {[["low", "Basse", "bg-gray-400"], ["normal", "Normale", "bg-sky-500"], ["high", "Haute", "bg-amber-500"], ["urgent", "Urgente", "bg-rose-500"]].map(([v, l, dot]) => (
              <label key={v} className="cursor-pointer">
                <input type="radio" name="priority" value={v} defaultChecked={v === "normal"} className="peer sr-only" />
                <span className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm text-gray-600 transition peer-checked:bg-white peer-checked:font-medium peer-checked:text-gray-900 peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-solar/40">
                  <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden />{l}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="min-w-56 flex-1 sm:max-w-xs"><Select label="Assigner à" name="assigned_to" placeholder="— Non assigné —" options={people} /></div>
        <p className="basis-full text-xs text-gray-500">L&apos;échéance est calculée selon vos délais cibles.</p>
      </section>

      <div className="flex justify-end"><SubmitButton>Créer le ticket</SubmitButton></div>
    </form>
  );
}

function FormSection({ n, title, sub, children }: { n: number; title: string; sub: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-solar text-sm font-semibold text-white">{n}</span>
        <div><h2 className="font-semibold text-gray-800">{title}</h2><p className="text-xs text-gray-500">{sub}</p></div>
      </div>
      {children}
    </section>
  );
}

function ChoiceCards({ name, items, defaultValue, compact }: { name: string; defaultValue: string; compact?: boolean; items: { value: string; label: string; hint?: string; icon?: string; dot?: string }[] }) {
  return (
    <div role="radiogroup" className={`grid gap-2 ${compact ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 lg:grid-cols-4"}`}>
      {items.map((it) => (
        <label key={it.value} className="cursor-pointer">
          <input type="radio" name={name} value={it.value} defaultChecked={it.value === defaultValue} className="peer sr-only" />
          <span className="flex items-center gap-3 rounded-xl border border-line bg-white p-3 text-sm shadow-sm transition hover:border-solar peer-checked:border-solar peer-checked:bg-solar-soft peer-checked:ring-2 peer-checked:ring-solar/30 peer-focus-visible:ring-2">
            {it.icon && <span className="text-xl" aria-hidden>{it.icon}</span>}
            {it.dot && <span className={`h-3 w-3 rounded-full ${it.dot}`} aria-hidden />}
            <span><span className="block font-medium">{it.label}</span>{it.hint && <span className="block text-xs text-gray-500">{it.hint}</span>}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

export function ManageForm({ id, priority, assignedTo, people }: { id: string; priority: string; assignedTo: string | null; people: Opt[] }) {
  const [state, action] = useActionState<FormState, FormData>(manageTicket.bind(null, id), {});
  return (
    <form action={action} className="space-y-3">
      <Msg s={state} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Select label="Priorité" name="priority" defaultValue={priority} options={entries(PRIORITIES)} />
        <Select label="Assigné à" name="assigned_to" defaultValue={assignedTo ?? ""} placeholder="— Non assigné —" options={people} />
      </div>
      <SubmitButton>Mettre à jour</SubmitButton>
    </form>
  );
}

export function StatusControl({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string>();
  return (
    <div className="space-y-1">
      <label className="block text-sm font-medium">
        Statut
        <select
          value={status}
          disabled={pending}
          onChange={(e) => start(async () => setErr((await setTicketStatus(id, e.target.value)).error))}
          className="mt-1 block w-full rounded-lg border border-line bg-white px-3 py-2 text-sm"
        >
          {Object.entries(STATUSES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      {err && <p role="alert" className="text-xs text-red-700">{err}</p>}
    </div>
  );
}

export function CommentForm({ ticketId }: { ticketId: string }) {
  const [state, action] = useActionState<FormState, FormData>(addComment.bind(null, ticketId), {});
  return (
    <form action={action} className="space-y-2" key={state.message}>
      <Msg s={state} />
      <Textarea label="Ajouter un commentaire" name="body" rows={3} required maxLength={4000} error={state.fieldErrors?.body} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="visible_to_customer" /> Visible par le client (portail)
      </label>
      <SubmitButton>Publier</SubmitButton>
    </form>
  );
}

export function InterventionForm({ ticketId, people }: { ticketId: string; people: Opt[] }) {
  const [state, action] = useActionState<FormState, FormData>(addIntervention.bind(null, ticketId), {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-3" key={state.message}>
      <Msg s={state} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Select label="Technicien" name="technician_id" required placeholder="Choisir…" options={people} error={e.technician_id} />
        <Input label="Date et heure (heure de Paris)" name="scheduled_at" type="datetime-local" required error={e.scheduled_at} />
        <Input label="Durée prévue (min)" name="duration_minutes" type="number" min={1} max={1440} error={e.duration_minutes} />
      </div>
      <SubmitButton>Planifier l&apos;intervention</SubmitButton>
    </form>
  );
}

export function InterventionActions({ id, ticketId, minutes }: { id: string; ticketId: string; minutes: number | null }) {
  const [open, setOpen] = useState(false);
  const [report, setReport] = useState("");
  const [mins, setMins] = useState(minutes ? String(minutes) : "");
  const [err, setErr] = useState<string>();
  const [pending, start] = useTransition();
  const go = (outcome: "done" | "cancelled") =>
    start(async () => {
      const r = await closeIntervention(id, ticketId, outcome, report, mins ? Number(mins) : null);
      setErr(r.error);
      if (!r.error) setOpen(false);
    });
  if (!open) return <button type="button" className={ghostCls} onClick={() => setOpen(true)}>Clôturer…</button>;
  return (
    <div className="space-y-2 rounded-lg border border-line p-3">
      <Textarea label="Compte rendu" rows={3} value={report} onChange={(e) => setReport(e.target.value)} />
      <Input label="Durée réelle (min)" type="number" min={1} max={1440} value={mins} onChange={(e) => setMins(e.target.value)} />
      {err && <p role="alert" className="text-xs text-red-700">{err}</p>}
      <div className="flex gap-2">
        <button type="button" disabled={pending} onClick={() => go("done")} className="rounded-lg bg-solar px-3 py-1 text-sm font-semibold text-white disabled:opacity-60">Réalisée</button>
        <button type="button" disabled={pending} onClick={() => go("cancelled")} className={ghostCls}>Annulée</button>
        <button type="button" onClick={() => setOpen(false)} className={ghostCls}>Fermer</button>
      </div>
    </div>
  );
}

export function SlaForm({ hours }: { hours: Partial<Record<string, number>> }) {
  const [state, action] = useActionState<FormState, FormData>(saveSla, {});
  return (
    <form action={action} className={box}>
      <Msg s={state} />
      <div className="grid gap-4 sm:grid-cols-4">
        {Object.entries(PRIORITIES).map(([k, label]) => (
          <Input key={k} label={`${label} (heures)`} name={k} type="number" min={0} step="0.5" defaultValue={hours[k] ?? ""} placeholder="Aucun" error={state.fieldErrors?.[k]} />
        ))}
      </div>
      <SubmitButton>Enregistrer</SubmitButton>
    </form>
  );
}
