"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { projectSchema, type ProjectInput } from "@/lib/validation/schemas";
import { computeKwc, validateSizing } from "@/lib/solar/sizing";
import { CONNECTION_TYPES, INSTALLATION_TYPES, ORIENTATIONS } from "@/lib/constants";
import { saveProject } from "@/server/actions/projects";
import { ErrorBox, FieldWrap, Input, Select, Textarea } from "@/components/ui/primitives";

const STEPS = ["Informations générales", "Type d'installation", "Raccordement", "Dimensionnement"];
const STEP_FIELDS: (keyof ProjectInput)[][] = [
  ["customer_id", "name", "site_address", "project_date", "owner_profile_id", "description"],
  ["installation_type"],
  ["connection_type"],
  ["sizing"],
];

const str = (v: unknown) => (v === "" || v == null ? undefined : String(v));
const num = (v: unknown) => (v === "" || v == null || Number.isNaN(Number(v)) ? undefined : Number(v));

type Props = {
  id: string | null;
  defaults?: Partial<ProjectInput>;
  customers: { id: string; name: string }[];
  members: { id: string; full_name: string }[];
  defaultOwner?: string;
};

export function ProjectForm({ id, defaults, customers, members, defaultOwner }: Props) {
  const [step, setStep] = useState(0);
  const [serverError, setServerError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<ProjectInput>({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      owner_profile_id: defaultOwner,
      ...defaults,
      sizing: defaults?.sizing ?? {},
    },
  });
  const { register, control, setValue, trigger, handleSubmit, formState } = form;
  const errors = formState.errors;
  const s = errors.sizing;

  const sizing = useWatch({ control, name: "sizing" });
  const installationType = useWatch({ control, name: "installation_type" });
  const connection = useWatch({ control, name: "connection_type" });
  const computed = useMemo(() => computeKwc(sizing?.panel_count, sizing?.panel_unit_power_wc), [sizing?.panel_count, sizing?.panel_unit_power_wc]);

  useEffect(() => {
    if (computed !== undefined) setValue("sizing.total_kwc", computed);
  }, [computed, setValue]);

  const check = validateSizing({ ...sizing, total_kwc: computed ?? sizing?.total_kwc }, installationType);

  async function next() {
    if (await trigger(STEP_FIELDS[step])) setStep((n) => n + 1);
  }

  const onSubmit = handleSubmit(async (values) => {
    if (check.errors.length) return;
    setSubmitting(true);
    setServerError(undefined);
    const res = await saveProject(id, values);
    // En cas de succès, l'action redirige : on ne revient ici qu'en cas d'erreur.
    if (res?.error) {
      setServerError(res.error);
      if (res.error.startsWith("Un projet")) setStep(0);
    }
    setSubmitting(false);
  });

  const n = (key: keyof NonNullable<ProjectInput["sizing"]>) => register(`sizing.${key}`, { setValueAs: num });
  const t = (key: keyof NonNullable<ProjectInput["sizing"]>) => register(`sizing.${key}`, { setValueAs: str });

  return (
    <form onSubmit={onSubmit} className="space-y-5 rounded-xl border border-line bg-white p-5 shadow-sm">
      <ol className="flex flex-wrap gap-2 text-sm" aria-label="Étapes">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? "step" : undefined} className={`rounded-full px-3 py-1 ${i === step ? "bg-solar text-white" : i < step ? "bg-solar-soft text-solar-dark" : "bg-gray-100 text-gray-500"}`}>
            {i + 1}. {label}
          </li>
        ))}
      </ol>

      <ErrorBox>{serverError}</ErrorBox>

      <div className={step === 0 ? "grid gap-4 sm:grid-cols-2" : "hidden"}>
        <Select label="Client" {...register("customer_id", { setValueAs: str })} placeholder="Choisir…" error={errors.customer_id?.message} options={customers.map((c) => ({ value: c.id, label: c.name }))} />
        <Input label="Nom du projet" {...register("name", { setValueAs: str })} error={errors.name?.message} />
        <Input label="Adresse du chantier" {...register("site_address", { setValueAs: str })} error={errors.site_address?.message} />
        <Input label="Date du projet" type="date" {...register("project_date", { setValueAs: str })} />
        <Select label="Commercial responsable" {...register("owner_profile_id", { setValueAs: str })} placeholder="Non attribué" options={members.map((m) => ({ value: m.id, label: m.full_name || "Sans nom" }))} />
        <div className="sm:col-span-2">
          <Textarea label="Description" {...register("description", { setValueAs: str })} error={errors.description?.message} />
        </div>
      </div>

      <fieldset className={step === 1 ? "space-y-2" : "hidden"}>
        <legend className="mb-2 text-sm font-medium text-gray-700">Type d&apos;installation</legend>
        {Object.entries(INSTALLATION_TYPES).map(([value, label]) => (
          <label key={value} className="flex cursor-pointer items-center gap-3 rounded-lg border border-line p-3 text-sm has-[:checked]:border-solar has-[:checked]:bg-solar-soft">
            <input type="radio" value={value} {...register("installation_type")} /> {label}
          </label>
        ))}
        {errors.installation_type && <p role="alert" className="text-xs text-red-600">{errors.installation_type.message}</p>}
      </fieldset>

      <fieldset className={step === 2 ? "space-y-2" : "hidden"}>
        <legend className="mb-2 text-sm font-medium text-gray-700">Raccordement électrique</legend>
        {Object.entries(CONNECTION_TYPES).map(([value, label]) => (
          <label key={value} className="flex cursor-pointer items-center gap-3 rounded-lg border border-line p-3 text-sm has-[:checked]:border-solar has-[:checked]:bg-solar-soft">
            <input type="radio" value={value} {...register("connection_type")} /> {label}
          </label>
        ))}
        {errors.connection_type && <p role="alert" className="text-xs text-red-600">{errors.connection_type.message}</p>}
        <p className="text-xs text-gray-500">Les postes de coûts de raccordement sont saisis lors de la création du devis : aucun tarif n&apos;est appliqué automatiquement.</p>
        {connection && <p className="text-xs text-gray-500">Sélection : {CONNECTION_TYPES[connection]}</p>}
      </fieldset>

      <div className={step === 3 ? "space-y-4" : "hidden"}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Nombre de panneaux" type="number" min="1" step="1" {...n("panel_count")} error={s?.panel_count?.message} />
          <Input label="Puissance unitaire des panneaux (Wc)" type="number" min="1" step="any" {...n("panel_unit_power_wc")} error={s?.panel_unit_power_wc?.message} />
          <Input label="Marque des panneaux" {...t("panel_brand")} />
          <Input label="Référence des panneaux" {...t("panel_reference")} />
          <FieldWrap label="Puissance totale (kWc)" hint={computed !== undefined ? "Calculée : panneaux × puissance unitaire." : "Saisissez-la ou renseignez les panneaux."}>
            <input type="number" min="0" step="any" readOnly={computed !== undefined} {...n("total_kwc")} className="mt-1 w-full rounded-lg border border-line bg-gray-50 px-3 py-2 text-sm read-only:bg-gray-100" />
          </FieldWrap>
          <Input label="Type d'onduleur" {...t("inverter_type")} />
          <Input label="Puissance des onduleurs (kW)" type="number" min="0" step="any" {...n("inverter_power_kw")} />
          <Input label="Nombre d'onduleurs" type="number" min="1" step="1" {...n("inverter_count")} />
          <Input label="Batteries (description)" {...t("battery_description")} />
          <Input label="Puissance de stockage (kW)" type="number" min="0" step="any" {...n("storage_power_kw")} />
          <Input label="Surface disponible (m²)" type="number" min="0" step="any" {...n("available_area_m2")} />
          <Input label="Type de toiture ou terrain" {...t("roof_type")} />
          <Select label="Orientation" {...t("orientation")} placeholder="Non précisée" options={ORIENTATIONS.map((o) => ({ value: o, label: o }))} />
          <Input label="Inclinaison (°)" type="number" min="0" max="90" step="any" {...n("tilt_deg")} error={s?.tilt_deg?.message} />
        </div>
        {check.errors.map((m) => <p key={m} role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{m}</p>)}
        {check.warnings.map((m) => <p key={m} className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{m}</p>)}
      </div>

      <div className="flex justify-between border-t border-line pt-4">
        <button type="button" disabled={step === 0} onClick={() => setStep((n) => n - 1)} className="rounded-lg border border-line px-4 py-2 text-sm disabled:opacity-40">
          Précédent
        </button>
        {step < STEPS.length - 1 ? (
          <button key="next" type="button" onClick={next} className="rounded-lg bg-solar px-4 py-2 text-sm font-semibold text-white hover:bg-solar-dark">
            Suivant
          </button>
        ) : (
          <button key="save" type="submit" disabled={submitting || check.errors.length > 0} className="rounded-lg bg-solar px-4 py-2 text-sm font-semibold text-white hover:bg-solar-dark disabled:opacity-60">
            {submitting ? "Patientez…" : "Enregistrer le projet"}
          </button>
        )}
      </div>
    </form>
  );
}
