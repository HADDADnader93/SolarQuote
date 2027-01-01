"use client";

import { Check, ChevronLeft, ChevronRight, ListChecks, type LucideIcon } from "lucide-react";
import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { ErrorBox, buttonCls, ghostCls } from "@/components/ui/primitives";

export type WizardStep = { title: string; subtitle?: string; icon: LucideIcon };

// En-tête commun : barre de progression, pastilles cliquables (étapes déjà vues) et titre de l'étape.
export function StepHeader({ steps, step, onGo }: { steps: WizardStep[]; step: number; onGo?: (i: number) => void }) {
  const cur = steps[step];
  const Icon = cur.icon;
  return (
    <div>
      <div className="h-1.5 overflow-hidden rounded-full bg-gray-100">
        <div className="h-full rounded-full bg-solar transition-all duration-500" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
      </div>
      <ol className="mt-3 flex items-center justify-between gap-1" aria-label="Étapes">
        {steps.map((s, i) => {
          const done = i < step;
          const SIcon = s.icon;
          return (
            <li key={s.title} aria-current={i === step ? "step" : undefined} className="flex flex-1 flex-col items-center gap-1">
              <button
                type="button"
                disabled={!done || !onGo}
                onClick={() => onGo?.(i)}
                aria-label={`${i + 1}. ${s.title}`}
                className={`flex h-9 w-9 items-center justify-center rounded-md border text-sm transition ${i === step ? "border-solar bg-solar text-white" : done ? "border-solar bg-solar-soft text-solar-dark hover:bg-solar hover:text-white" : "border-line bg-white text-slate-400"}`}
              >
                {done ? <Check className="h-4 w-4" aria-hidden /> : <SIcon className="h-4 w-4" aria-hidden />}
              </button>
              <span className={`hidden text-center text-xs leading-tight sm:block ${i === step ? "font-semibold text-solar-dark" : "text-slate-500"}`}>{s.title}</span>
            </li>
          );
        })}
      </ol>
      <div key={step} className="fade-up mt-5 border-b border-line pb-3">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Étape {step + 1} / {steps.length}</p>
        <h2 className="mt-0.5 flex items-center gap-2 text-lg font-semibold leading-tight"><Icon className="h-4 w-4 text-solar-dark" aria-hidden />{cur.title}</h2>
        {cur.subtitle && <p className="mt-0.5 text-sm text-slate-500">{cur.subtitle}</p>}
      </div>
    </div>
  );
}

export function StepFooter({ step, last, onBack, onNext, submitLabel, submitDisabled, busy }: { step: number; last: boolean; onBack: () => void; onNext: () => void; submitLabel: string; submitDisabled?: boolean; busy?: boolean }) {
  return (
    <div className="flex justify-between gap-2 border-t border-line pt-4">
      <button type="button" disabled={step === 0} onClick={onBack} className={ghostCls}>
        <ChevronLeft className="h-4 w-4" aria-hidden />Précédent
      </button>
      {last ? <PendingSubmit label={submitLabel} disabled={submitDisabled} busy={busy} /> : (
        <button key="next" type="button" onClick={onNext} className={buttonCls}>Suivant<ChevronRight className="h-4 w-4" aria-hidden /></button>
      )}
    </div>
  );
}

function PendingSubmit({ label, disabled, busy }: { label: string; disabled?: boolean; busy?: boolean }) {
  const { pending } = useFormStatus();
  const wait = pending || busy;
  return <button key="save" type="submit" disabled={wait || disabled} className={buttonCls}>{wait ? "Patientez…" : label}</button>;
}

type RecapField = { name: string; label: string };
type Step = WizardStep & { fields: string[]; content: React.ReactNode; recap?: RecapField[] };

function display(form: HTMLFormElement, name: string): string {
  const el = form.elements.namedItem(name);
  if (!el) return "";
  if (el instanceof RadioNodeList) {
    const checked = Array.from(el).find((x) => (x as HTMLInputElement).checked) as HTMLInputElement | undefined;
    return checked?.closest("label")?.textContent?.trim() ?? "";
  }
  if (el instanceof HTMLSelectElement) return el.value ? (el.selectedOptions[0]?.text ?? "") : "";
  if (el instanceof HTMLInputElement) {
    if (el.type === "checkbox") return el.checked ? "Oui" : "Non";
    if (el.type === "file") return el.files?.[0]?.name ?? "";
  }
  return (el as HTMLInputElement).value.trim();
}

export function RecapList({ rows }: { rows: { title: string; items: [string, string][]; onEdit?: () => void }[] }) {
  return (
    <div className="space-y-4">
      {rows.map((g) => (
        <section key={g.title} className="rounded-xl border border-line">
          <header className="flex items-center justify-between border-b border-line bg-gray-50 px-4 py-2">
            <h3 className="text-sm font-semibold text-slate-700">{g.title}</h3>
            {g.onEdit && <button type="button" onClick={g.onEdit} className="text-sm text-solar-dark hover:underline">Modifier</button>}
          </header>
          <dl className="divide-y divide-line text-sm">
            {g.items.map(([k, v]) => (
              <div key={k} className="flex flex-col gap-0.5 px-4 py-2 sm:flex-row sm:gap-4">
                <dt className="text-slate-500 sm:w-48 sm:shrink-0">{k}</dt>
                <dd className="min-w-0 break-words font-medium">{v || <span className="font-normal text-slate-400">Non renseigné</span>}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

// Formulaire en étapes pour les server actions : toutes les étapes restent montées dans le même <form>
// (les valeurs saisies sont conservées) ; seule l'étape courante est visible.
export function Wizard({ steps, action, error, fieldErrors, submitLabel, children }: {
  steps: Step[];
  action: (fd: FormData) => void;
  error?: string;
  fieldErrors?: Record<string, string>;
  submitLabel: string;
  children?: React.ReactNode;
}) {
  const [step, setStep] = useState(0);
  const [seen, setSeen] = useState<unknown>(null);
  const ref = useRef<HTMLFormElement>(null);

  // Après un refus du serveur, on revient à la première étape concernée.
  if (fieldErrors !== seen && fieldErrors && Object.keys(fieldErrors).length) {
    setSeen(fieldErrors);
    const i = steps.findIndex((s) => s.fields.some((f) => fieldErrors[f]));
    if (i >= 0 && i !== step) setStep(i);
  }

  function validCurrent() {
    const els = ref.current?.querySelectorAll<HTMLElement>(`[data-step="${step}"] input, [data-step="${step}"] select, [data-step="${step}"] textarea`);
    for (const el of els ?? []) {
      if ("reportValidity" in el && !(el as HTMLInputElement).reportValidity()) return false;
    }
    return true;
  }
  const [recap, setRecap] = useState<{ title: string; items: [string, string][]; onEdit: () => void }[]>([]);
  const total = steps.length + 1;
  const next = () => {
    if (!validCurrent()) return;
    const n = step + 1;
    if (n === steps.length && ref.current) {
      const form = ref.current;
      setRecap(steps.map((st, i) => ({ title: st.title, onEdit: () => setStep(i), items: (st.recap ?? []).map((f) => [f.label, display(form, f.name)] as [string, string]) })));
    }
    setStep(Math.min(n, total - 1));
  };
  const last = step === total - 1;
  const all: WizardStep[] = [...steps, { title: "Récapitulatif", subtitle: "Vérifiez les informations avant l'enregistrement", icon: ListChecks }];

  return (
    <form
      ref={ref}
      action={action}
      onKeyDown={(e) => {
        const t = e.target as HTMLElement;
        if (e.key === "Enter" && !last && t.tagName === "INPUT") { e.preventDefault(); next(); }
      }}
      className="space-y-5 rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6"
    >
      <StepHeader steps={all} step={step} onGo={setStep} />
      <ErrorBox>{error}</ErrorBox>
      {steps.map((s, i) => (
        <div key={s.title} data-step={i} hidden={i !== step} className={i === step ? "fade-up space-y-4" : undefined}>{s.content}</div>
      ))}
      <div hidden={!last} className={last ? "fade-up" : undefined}><RecapList rows={recap} /></div>
      {last && children}
      <StepFooter step={step} last={last} onBack={() => setStep((n) => Math.max(0, n - 1))} onNext={next} submitLabel={submitLabel} />
    </form>
  );
}
