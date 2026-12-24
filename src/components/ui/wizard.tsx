"use client";

import { Check, ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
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
                className={`flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm transition ${i === step ? "scale-110 border-solar bg-solar text-white shadow-md" : done ? "border-solar bg-solar-soft text-solar-dark hover:bg-solar hover:text-white" : "border-line bg-white text-gray-400"}`}
              >
                {done ? <Check className="h-4 w-4" aria-hidden /> : <SIcon className="h-4 w-4" aria-hidden />}
              </button>
              <span className={`hidden text-center text-[11px] leading-tight sm:block ${i === step ? "font-semibold text-solar-dark" : "text-gray-500"}`}>{s.title}</span>
            </li>
          );
        })}
      </ol>
      <div key={step} className="fade-up mt-5 flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-solar-soft text-solar-dark"><Icon className="h-5 w-5" aria-hidden /></span>
        <div>
          <p className="text-xs text-gray-500">Étape {step + 1} sur {steps.length}</p>
          <h2 className="text-lg font-semibold leading-tight">{cur.title}</h2>
          {cur.subtitle && <p className="text-sm text-gray-500">{cur.subtitle}</p>}
        </div>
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

type Step = WizardStep & { fields: string[]; content: React.ReactNode };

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
  const next = () => { if (validCurrent()) setStep((n) => Math.min(n + 1, steps.length - 1)); };
  const last = step === steps.length - 1;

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
      <StepHeader steps={steps} step={step} onGo={setStep} />
      <ErrorBox>{error}</ErrorBox>
      {steps.map((s, i) => (
        <div key={s.title} data-step={i} hidden={i !== step} className={i === step ? "fade-up space-y-4" : undefined}>{s.content}</div>
      ))}
      {last && children}
      <StepFooter step={step} last={last} onBack={() => setStep((n) => Math.max(0, n - 1))} onNext={next} submitLabel={submitLabel} />
    </form>
  );
}
