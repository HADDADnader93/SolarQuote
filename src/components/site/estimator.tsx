"use client";

import { CalendarClock, Home, Ruler, Sun, type LucideIcon } from "lucide-react";
import { useActionState, useRef, useState } from "react";
import { submitLead } from "@/server/actions/site";
import type { FormState } from "@/server/actions/helpers";
import { estimate, type SiteConfig } from "@/lib/site/estimate";
import { ORIENTATIONS } from "@/lib/constants";
import { Input, Select, Textarea } from "@/components/ui/primitives";
import { StepFooter, StepHeader, type WizardStep } from "@/components/ui/wizard";

const STEPS: WizardStep[] = [
  { title: "Votre projet", subtitle: "Type de site et consommation électrique", icon: Home },
  { title: "Votre site", subtitle: "Surface disponible et localisation", icon: Ruler },
  { title: "Estimation", subtitle: "Résultat indicatif selon vos données", icon: Sun },
  { title: "Rendez-vous", subtitle: "Échangez avec un expert", icon: CalendarClock as LucideIcon },
];

export function Estimator({ slug, cfg, currency, expertHours }: { slug: string; cfg: SiteConfig | null; currency: string; expertHours: string | null }) {
  const [state, action] = useActionState<FormState, FormData>(submitLead.bind(null, slug), {});
  const [step, setStep] = useState(0);
  const [kwh, setKwh] = useState("");
  const [bill, setBill] = useState("");
  const [area, setArea] = useState("");
  const ref = useRef<HTMLFormElement>(null);
  const [tomorrow] = useState(() => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10));
  const e = state.fieldErrors ?? {};
  const v = (k: string) => state.values?.[k] ?? "";
  const money = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);
  const num = (s: string) => (s === "" ? undefined : Number(s));
  const est = cfg ? estimate({ annualKwh: num(kwh), monthlyBill: num(bill), areaM2: num(area) }, cfg) : null;

  if (state.message) {
    return (
      <div className="rounded-2xl border border-line bg-white p-8 text-center shadow-sm" role="status">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-solar-soft text-solar-dark"><CalendarClock className="h-6 w-6" aria-hidden /></span>
        <h3 className="mt-4 text-xl font-semibold">Demande envoyée</h3>
        <p className="mt-2 text-slate-600">{state.message} Un expert vous recontactera très prochainement.</p>
      </div>
    );
  }

  function valid() {
    const els = ref.current?.querySelectorAll<HTMLInputElement>(`[data-step="${step}"] input, [data-step="${step}"] select`);
    for (const el of els ?? []) if (!el.reportValidity()) return false;
    if (step === 0 && !kwh && !bill) { ref.current?.querySelector<HTMLInputElement>('[name="monthly_bill"]')?.setCustomValidity("Indiquez votre consommation ou votre facture."); ref.current?.querySelector<HTMLInputElement>('[name="monthly_bill"]')?.reportValidity(); return false; }
    return true;
  }
  const next = () => { if (valid()) setStep((n) => Math.min(n + 1, STEPS.length - 1)); };
  const pane = (i: number) => ({ "data-step": i, hidden: i !== step, className: i === step ? "fade-up space-y-4" : undefined });

  return (
    <form ref={ref} action={action} onKeyDown={(ev) => { if (ev.key === "Enter" && step < STEPS.length - 1 && (ev.target as HTMLElement).tagName === "INPUT") { ev.preventDefault(); next(); } }} className="space-y-5 rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6">
      <StepHeader steps={STEPS} step={step} onGo={setStep} />
      {state.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />

      <div {...pane(0)}>
        <div className="grid gap-2 sm:grid-cols-2">
          {[["residential", "Particulier"], ["professional", "Professionnel"]].map(([value, label]) => (
            <label key={value} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line p-3 text-sm transition has-[:checked]:border-solar has-[:checked]:bg-solar-soft">
              <input type="radio" name="project_type" value={value} defaultChecked={(v("project_type") || "residential") === value} /> {label}
            </label>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Facture d'électricité mensuelle" name="monthly_bill" type="number" min="0" step="any" value={bill} onChange={(ev) => { ev.target.setCustomValidity(""); setBill(ev.target.value); }} error={e.monthly_bill} hint={`Montant moyen en ${currency}`} />
          <Input label="ou consommation annuelle (kWh)" name="annual_kwh" type="number" min="0" step="any" value={kwh} onChange={(ev) => setKwh(ev.target.value)} error={e.annual_kwh} hint="Indiquée sur votre facture" />
        </div>
      </div>

      <div {...pane(1)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Surface disponible (m²)" name="area_m2" type="number" min="0" step="any" value={area} onChange={(ev) => setArea(ev.target.value)} hint="Facultatif" />
          <Input label="Type de toiture ou terrain" name="roof_type" defaultValue={v("roof_type")} placeholder="Tuiles, bac acier, terrasse, sol…" />
          <Select label="Orientation" name="orientation" defaultValue={v("orientation")} placeholder="Je ne sais pas" options={ORIENTATIONS.map((o) => ({ value: o, label: o }))} />
          <Input label="Code postal" name="postal_code" inputMode="numeric" defaultValue={v("postal_code")} />
          <Input label="Ville" name="city" defaultValue={v("city")} />
        </div>
      </div>

      <div {...pane(2)}>
        {est ? (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[["Puissance conseillée", `${est.kwc} kWc`], ["Production annuelle", `${est.annualProductionKwh.toLocaleString("fr-FR")} kWh`], ["Économies estimées", `${money(est.annualSavings)} / an`], ["Budget indicatif", money(est.cost)]].map(([k, val]) => (
                <div key={k} className="rounded-xl border border-line bg-solar-soft/40 p-3">
                  <p className="text-xs text-slate-500">{k}</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-solar-dark">{val}</p>
                </div>
              ))}
            </div>
            <ul className="space-y-1 text-sm text-slate-600">
              <li>Couverture de votre consommation : <b>{est.coveragePct} %</b></li>
              {est.paybackYears && <li>Retour sur investissement indicatif : <b>{est.paybackYears.toLocaleString("fr-FR")} ans</b></li>}
              {est.limitedBy === "toiture" && <li>La puissance est limitée par la surface disponible.</li>}
            </ul>
          </>
        ) : (
          <p className="rounded-lg bg-gray-50 p-4 text-sm text-slate-600">{cfg ? "Renseignez votre consommation à l'étape 1 pour obtenir une estimation." : "L'estimation chiffrée sera établie par notre expert à partir des informations que vous avez indiquées."}</p>
        )}
        <p className="text-xs text-slate-500">Estimation indicative non contractuelle, établie à partir de vos données et d&apos;hypothèses moyennes. Un expert affinera l&apos;étude avec vous.</p>
      </div>

      <div {...pane(3)}>
        {expertHours && <p className="rounded-lg bg-solar-soft/60 p-3 text-sm text-solar-dark">Disponibilités de nos experts : {expertHours}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Nom et prénom" name="name" required defaultValue={v("name")} error={e.name} autoComplete="name" />
          <Input label="E-mail" name="email" type="email" required defaultValue={v("email")} error={e.email} autoComplete="email" />
          <Input label="Téléphone" name="phone" type="tel" defaultValue={v("phone")} autoComplete="tel" />
          <Input label="Jour souhaité" name="preferred_date" type="date" min={tomorrow} defaultValue={v("preferred_date")} />
          <Select label="Créneau" name="preferred_slot" defaultValue={v("preferred_slot")} placeholder="Peu importe" options={[{ value: "morning", label: "Matin" }, { value: "afternoon", label: "Après-midi" }, { value: "evening", label: "Fin de journée" }]} />
        </div>
        <Textarea label="Message (facultatif)" name="message" defaultValue={v("message")} />
        <label className="flex items-start gap-2 text-sm text-slate-700">
          <input type="checkbox" name="consent" required className="mt-0.5 h-4 w-4" />
          J&apos;accepte d&apos;être recontacté au sujet de ma demande ; mes données ne servent qu&apos;à cet échange.
        </label>
        {e.consent && <p role="alert" className="text-xs text-red-600">{e.consent}</p>}
      </div>

      <StepFooter step={step} last={step === STEPS.length - 1} onBack={() => setStep((n) => Math.max(0, n - 1))} onNext={next} submitLabel="Demander un rendez-vous" />
    </form>
  );
}
