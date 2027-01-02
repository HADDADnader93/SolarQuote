"use client";

import { BatteryCharging, ClipboardList, ListChecks, Plug, MapPin, Ruler, Sun, Zap } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { projectSchema, type ProjectInput } from "@/lib/validation/schemas";
import { computeKwc, validateSizing } from "@/lib/solar/sizing";
import { CONNECTION_TYPES, INSTALLATION_TYPES, ORIENTATIONS, ROOF_TYPES } from "@/lib/constants";
import { saveProject } from "@/server/actions/projects";
import { ErrorBox, FieldWrap, Input, Select, Textarea } from "@/components/ui/primitives";
import { RecapList, StepFooter, StepHeader, type WizardStep } from "@/components/ui/wizard";

const STEPS: WizardStep[] = [
  { title: "Informations générales", subtitle: "Client, nom et chantier", icon: ClipboardList },
  { title: "Type d'installation", subtitle: "Nature de l'installation", icon: Sun },
  { title: "Raccordement", subtitle: "Basse ou haute tension", icon: Plug },
  { title: "Site", subtitle: "Surface, toiture, orientation", icon: MapPin },
  { title: "Panneaux", subtitle: "Nombre et puissance", icon: Ruler },
  { title: "Onduleurs", subtitle: "Puissance et nombre", icon: Zap },
  { title: "Batteries", subtitle: "Stockage (facultatif)", icon: BatteryCharging },
  { title: "Récapitulatif", subtitle: "Vérifiez les informations avant l'enregistrement", icon: ListChecks },
];
const STEP_FIELDS: (keyof ProjectInput)[][] = [
  ["customer_id", "name", "site_address", "project_date", "owner_profile_id", "description"],
  ["installation_type"],
  ["connection_type"],
  ["sizing"],
  ["sizing"],
  ["sizing"],
  ["sizing"],
];

// Repli quand le produit n'a pas de puissance saisie : « Panneau 450 Wc » -> 450.
const wattsFromName = (name: string) => { const m = /(\d+(?:[.,]\d+)?)\s*(?:wc|wp|w)\b/i.exec(name); return m ? Number(m[1].replace(",", ".")) : undefined; };
const str = (v: unknown) => (v === "" || v == null ? undefined : String(v));
const num = (v: unknown) => (v === "" || v == null || Number.isNaN(Number(v)) ? undefined : Number(v));

type Props = {
  id: string | null;
  defaults?: Partial<ProjectInput>;
  customers: { id: string; name: string }[];
  members: { id: string; full_name: string }[];
  defaultOwner?: string;
  equipment?: Equipment[];
};
type Equipment = { id: string; name: string; brand: string | null; reference: string | null; category: string; power_w: number | null; area_m2: number | null };

export function ProjectForm({ id, defaults, customers, members, defaultOwner, equipment = [] }: Props) {
  const [step, setStep] = useState(0);
  const [serverError, setServerError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [panelArea, setPanelArea] = useState("");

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

  const areaPerPanel = Number(panelArea.replace(",", "."));
  const maxPanels = sizing?.available_area_m2 && areaPerPanel > 0 ? Math.floor(sizing.available_area_m2 / areaPerPanel) : undefined;
  const inverterTotal = sizing?.inverter_count && sizing?.inverter_power_kw ? Math.round(sizing.inverter_count * sizing.inverter_power_kw * 1000) / 1000 : undefined;
  const storageTotal = sizing?.battery_count && sizing?.battery_unit_power_kw ? Math.round(sizing.battery_count * sizing.battery_unit_power_kw * 1000) / 1000 : undefined;

  useEffect(() => {
    if (storageTotal !== undefined) setValue("sizing.storage_power_kw", storageTotal);
  }, [storageTotal, setValue]);

  useEffect(() => {
    if (computed !== undefined) setValue("sizing.total_kwc", computed);
  }, [computed, setValue]);

  const panels = equipment.filter((p) => p.category === "Panneaux photovoltaïques");
  const inverters = equipment.filter((p) => p.category === "Onduleurs" || p.category === "Micro-onduleurs");
  const batteries = equipment.filter((p) => p.category === "Batteries");
  const kw = (w: number) => Math.round(w) / 1000;
  const pick = (list: Equipment[], id: string, apply: (p: Equipment) => void) => {
    const p = list.find((x) => x.id === id);
    if (p) apply(p);
  };
  const fill = (key: keyof NonNullable<ProjectInput["sizing"]>, v: string | number | null | undefined) => v != null && v !== "" && setValue(`sizing.${key}`, v as never, { shouldDirty: true });

  const [batteryOverride, setBatteryOverride] = useState<boolean | null>(null);
  const needsBattery = installationType === "battery" || (batteryOverride ?? Boolean(sizing?.battery_count || sizing?.battery_description || sizing?.storage_power_kw));
  const toggleBattery = (on: boolean) => {
    setBatteryOverride(on);
    if (!on) for (const k of ["battery_count", "battery_unit_power_kw", "battery_description", "storage_power_kw"] as const) setValue(`sizing.${k}`, undefined as never, { shouldDirty: true });
  };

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

  const checkBlock = (
    <>
      {check.errors.map((m) => <p key={m} role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{m}</p>)}
      {check.warnings.map((m) => <p key={m} className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{m}</p>)}
    </>
  );
  const values = form.getValues();
  const recapRows = step === 7 ? [
    { title: STEPS[0].title, onEdit: () => setStep(0), items: [
      ["Client", customers.find((c) => c.id === values.customer_id)?.name ?? ""], ["Nom du projet", values.name ?? ""], ["Adresse du chantier", values.site_address ?? ""],
      ["Date du projet", values.project_date ?? ""], ["Commercial responsable", members.find((m) => m.id === values.owner_profile_id)?.full_name ?? ""], ["Description", values.description ?? ""],
    ] as [string, string][] },
    { title: STEPS[1].title, onEdit: () => setStep(1), items: [["Type", values.installation_type ? INSTALLATION_TYPES[values.installation_type] : ""]] as [string, string][] },
    { title: STEPS[2].title, onEdit: () => setStep(2), items: [["Raccordement", values.connection_type ? CONNECTION_TYPES[values.connection_type] : ""]] as [string, string][] },
    { title: "Dimensionnement", onEdit: () => setStep(3), items: [
      ["Panneaux", sizing?.panel_count ? `${sizing.panel_count} × ${sizing.panel_unit_power_wc ?? "?"} Wc` : ""], ["Puissance totale", computed ?? sizing?.total_kwc ? `${computed ?? sizing?.total_kwc} kWc` : ""],
      ["Onduleurs", sizing?.inverter_count ? `${sizing.inverter_count} × ${sizing.inverter_power_kw ?? "?"} kW ${sizing.inverter_type ?? ""}`.trim() : ""], ["Batteries", sizing?.battery_count ? `${sizing.battery_count} × ${sizing.battery_unit_power_kw ?? "?"} kW ${sizing.battery_description ?? ""}`.trim() : sizing?.battery_description ?? ""], ["Stockage total", sizing?.storage_power_kw ? `${sizing.storage_power_kw} kW` : ""],
      ["Surface disponible", sizing?.available_area_m2 ? `${sizing.available_area_m2} m²` : ""], ["Toiture / terrain", sizing?.roof_type ?? ""], ["Orientation", sizing?.orientation ?? ""], ["Inclinaison", sizing?.tilt_deg != null ? `${sizing.tilt_deg}°` : ""],
    ] as [string, string][] },
  ] : [];

  const n = (key: keyof NonNullable<ProjectInput["sizing"]>) => register(`sizing.${key}`, { setValueAs: num });
  const t = (key: keyof NonNullable<ProjectInput["sizing"]>) => register(`sizing.${key}`, { setValueAs: str });

  return (
    <form onSubmit={onSubmit} className="space-y-5 rounded-xl border border-line bg-white p-5 shadow-sm">
      <StepHeader steps={STEPS} step={step} onGo={setStep} />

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
          <Input label="Surface disponible (m²)" type="number" min="0" step="any" {...n("available_area_m2")} />
          <Select label="Type de toiture ou terrain" {...t("roof_type")} placeholder="Non précisé" options={[...ROOF_TYPES, ...(sizing?.roof_type && !(ROOF_TYPES as readonly string[]).includes(sizing.roof_type) ? [sizing.roof_type] : [])].map((o) => ({ value: o, label: o }))} />
          <Select label="Orientation" {...t("orientation")} placeholder="Non précisée" options={ORIENTATIONS.map((o) => ({ value: o, label: o }))} />
          <Input label="Inclinaison (°)" type="number" min="0" max="90" step="any" {...n("tilt_deg")} error={s?.tilt_deg?.message} />
        </div>
        <p className="text-xs text-gray-500">La surface disponible sert à estimer le nombre de panneaux à l&apos;étape suivante. Excluez les zones inutilisables (cheminées, velux, ombrages).</p>
      </div>

      <div className={step === 4 ? "space-y-4" : "hidden"}>
        <div className="grid gap-4 sm:grid-cols-2">
          {panels.length > 0 && (
            <div className="sm:col-span-2">
              <Select label="Panneau du catalogue (pré-remplit marque, référence et puissance)" value="" onChange={(e) => pick(panels, e.target.value, (p) => { fill("panel_brand", p.brand); fill("panel_reference", p.reference ?? p.name); fill("panel_unit_power_wc", p.power_w ?? wattsFromName(p.name)); if (p.area_m2) { setPanelArea(String(p.area_m2)); const max = sizing?.available_area_m2 ? Math.floor(sizing.available_area_m2 / p.area_m2) : 0; if (max > 0 && !sizing?.panel_count) fill("panel_count", max); } })} placeholder="Choisir dans le catalogue…" options={panels.map((p) => ({ value: p.id, label: [p.name, p.power_w ? `${p.power_w} Wc` : null].filter(Boolean).join(" · ") }))} />
            </div>
          )}
          <Input label="Marque des panneaux" {...t("panel_brand")} />
          <Input label="Référence des panneaux" {...t("panel_reference")} />
          <Input label="Nombre de panneaux" type="number" min="1" step="1" {...n("panel_count")} error={s?.panel_count?.message} />
          <Input label="Puissance unitaire des panneaux (Wc)" type="number" min="1" step="any" {...n("panel_unit_power_wc")} error={s?.panel_unit_power_wc?.message} />
          <FieldWrap label="Puissance totale (kWc)" hint={computed !== undefined ? "Calculée : panneaux × puissance unitaire." : "Saisissez-la ou renseignez les panneaux."}>
            <input type="number" min="0" step="any" readOnly={computed !== undefined} {...n("total_kwc")} className="mt-1 w-full rounded-lg border border-line bg-gray-50 px-3 py-2 text-sm read-only:bg-gray-100" />
          </FieldWrap>
          <Input label="Surface d'un panneau (m²)" type="number" min="0" step="any" value={panelArea} onChange={(e) => setPanelArea(e.target.value)} hint="Rempli depuis le catalogue, ou saisissez-la (longueur × largeur)." />
          {maxPanels !== undefined && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg bg-solar-soft p-3 text-sm sm:col-span-2">
              <span>Surface disponible : jusqu&apos;à <strong>{maxPanels} panneaux</strong>{maxPanels > 0 && areaPerPanel > 0 ? ` (≈ ${(Math.round(maxPanels * areaPerPanel * (sizing?.panel_unit_power_wc ?? 0)) / 1000) || "?"} kWc)` : ""}. Estimation brute, hors ombrages et contraintes de pose.</span>
              {maxPanels > 0 && <button type="button" onClick={() => setValue("sizing.panel_count", maxPanels, { shouldDirty: true })} className="rounded-lg border border-solar px-3 py-1 font-medium text-solar-dark hover:bg-white">Utiliser {maxPanels}</button>}
            </div>
          )}
        </div>
        {checkBlock}
      </div>

      <div className={step === 5 ? "space-y-4" : "hidden"}>
        <div className="grid gap-4 sm:grid-cols-2">
          {inverters.length > 0 && (
            <div className="sm:col-span-2">
              <Select label="Onduleur du catalogue (pré-remplit type et puissance)" value="" onChange={(e) => pick(inverters, e.target.value, (p) => { fill("inverter_type", [p.brand, p.name].filter(Boolean).join(" ")); if (p.power_w) fill("inverter_power_kw", kw(p.power_w)); })} placeholder="Choisir dans le catalogue…" options={inverters.map((p) => ({ value: p.id, label: [p.name, p.power_w ? `${kw(p.power_w)} kW` : null].filter(Boolean).join(" · ") }))} />
            </div>
          )}
          <Input label="Type d'onduleur" {...t("inverter_type")} />
          <Input label="Puissance unitaire de l'onduleur (kW)" type="number" min="0" step="any" {...n("inverter_power_kw")} />
          <Input label="Nombre d'onduleurs" type="number" min="1" step="1" {...n("inverter_count")} hint={inverterTotal !== undefined ? `Puissance totale onduleurs : ${inverterTotal} kW` : undefined} />
        </div>
        {checkBlock}
      </div>

      <div className={step === 6 ? "space-y-4" : "hidden"}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-sm font-medium text-gray-800 sm:col-span-2">
            <input type="checkbox" checked={needsBattery} disabled={installationType === "battery"} onChange={(e) => toggleBattery(e.target.checked)} className="h-4 w-4 accent-amber-500" />
            Ce projet inclut des batteries{installationType === "battery" ? " (type d'installation avec batteries)" : ""}
          </label>
          {!needsBattery && <p className="text-sm text-gray-500 sm:col-span-2">Pas de stockage pour ce projet : vous pouvez passer à l&apos;étape suivante.</p>}
          {needsBattery && (<>
          {batteries.length > 0 && (
            <div className="sm:col-span-2">
              <Select label="Batterie du catalogue (pré-remplit description et puissance)" value="" onChange={(e) => pick(batteries, e.target.value, (p) => { fill("battery_description", [p.brand, p.name].filter(Boolean).join(" ")); if (p.power_w) fill("battery_unit_power_kw", kw(p.power_w)); })} placeholder="Choisir dans le catalogue…" options={batteries.map((p) => ({ value: p.id, label: [p.name, p.power_w ? `${kw(p.power_w)} kW` : null].filter(Boolean).join(" · ") }))} />
            </div>
          )}
          <Input label="Batteries (description)" {...t("battery_description")} />
          <Input label="Puissance unitaire de la batterie (kW)" type="number" min="0" step="any" {...n("battery_unit_power_kw")} />
          <Input label="Nombre de batteries" type="number" min="1" step="1" {...n("battery_count")} />
          <FieldWrap label="Puissance de stockage totale (kW)" hint={storageTotal !== undefined ? "Calculée : batteries × puissance unitaire." : "Saisissez-la ou renseignez les batteries."}>
            <input type="number" min="0" step="any" readOnly={storageTotal !== undefined} {...n("storage_power_kw")} className="mt-1 w-full rounded-lg border border-line bg-gray-50 px-3 py-2 text-sm read-only:bg-gray-100" />
          </FieldWrap>
          </>)}
        </div>
        {checkBlock}
      </div>

      <div className={step === 7 ? "fade-up" : "hidden"}>
        {step === 7 && <RecapList rows={recapRows} />}
        {check.errors.map((m) => <p key={m} role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{m}</p>)}
      </div>

      <StepFooter step={step} last={step === STEPS.length - 1} onBack={() => setStep((n) => n - 1)} onNext={next} submitLabel="Enregistrer le projet" submitDisabled={check.errors.length > 0} busy={submitting} />
    </form>
  );
}
