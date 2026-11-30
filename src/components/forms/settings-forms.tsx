"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { deleteCostTemplate, removeLogo, saveCompany, saveCostTemplate, saveQuoteSettings, savePdfSettings, uploadLogo } from "@/server/actions/settings";
import type { FormState } from "@/server/actions/helpers";
import { CONNECTION_ITEMS, CONNECTION_SOURCES } from "@/lib/quote/connection";
import { ErrorBox, ghostCls, Input, Select, SubmitButton, Textarea } from "@/components/ui/primitives";

type Row = Record<string, string | number | null | undefined>;
const box = "space-y-4 rounded-xl border border-line bg-white p-5 shadow-sm";

function Feedback({ state }: { state: FormState }) {
  return (
    <>
      <ErrorBox>{state.error}</ErrorBox>
      {state.message && <p role="status" className="text-sm text-green-700">{state.message}</p>}
    </>
  );
}

export function CompanyForm({ org }: { org: Row }) {
  const [state, action] = useActionState<FormState, FormData>(saveCompany, {});
  const e = state.fieldErrors ?? {};
  const v = (k: string) => String(org[k] ?? "");
  return (
    <form action={action} className={box}>
      <Feedback state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Raison sociale" name="name" required defaultValue={v("name")} error={e.name} />
        <Input label="SIRET" name="siret" inputMode="numeric" defaultValue={v("siret")} error={e.siret} />
        <Input label="N° TVA intracommunautaire" name="vat_number" defaultValue={v("vat_number")} error={e.vat_number} />
        <Input label="E-mail" name="email" type="email" defaultValue={v("email")} error={e.email} />
        <Input label="Téléphone" name="phone" type="tel" defaultValue={v("phone")} error={e.phone} />
        <Input label="Adresse" name="address" defaultValue={v("address")} error={e.address} />
        <Input label="Code postal" name="postal_code" defaultValue={v("postal_code")} error={e.postal_code} />
        <Input label="Ville" name="city" defaultValue={v("city")} error={e.city} />
      </div>
      <SubmitButton>Enregistrer</SubmitButton>
    </form>
  );
}

export function LogoForm({ logoUrl }: { logoUrl: string | null }) {
  const [state, action] = useActionState<FormState, FormData>(uploadLogo, {});
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <form action={action} className={box}>
      <Feedback state={state} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {logoUrl ? <img src={logoUrl} alt="Logo actuel" className="max-h-20" /> : <p className="text-sm text-gray-500">Aucun logo.</p>}
      <Input label="Logo (PNG ou JPEG, 2 Mo max)" name="logo" type="file" accept="image/png,image/jpeg" required />
      <div className="flex gap-2">
        <SubmitButton>Téléverser</SubmitButton>
        {logoUrl && (
          <button type="button" disabled={pending} className={ghostCls} onClick={() => start(async () => { await removeLogo(); router.refresh(); })}>
            Retirer le logo
          </button>
        )}
      </div>
    </form>
  );
}

export function QuoteSettingsForm({ s }: { s: Row }) {
  const [state, action] = useActionState<FormState, FormData>(saveQuoteSettings, {});
  const e = state.fieldErrors ?? {};
  const v = (k: string) => String(s[k] ?? "");
  const pct = s.default_margin_rate == null ? "" : String(Math.round(Number(s.default_margin_rate) * 10000) / 100);
  return (
    <form action={action} className={box}>
      <Feedback state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Préfixe des devis" name="quote_prefix" required defaultValue={v("quote_prefix")} error={e.quote_prefix} />
        <Input label="Prochain numéro" name="next_quote_number" type="number" min={Number(s.next_quote_number) || 1} required defaultValue={v("next_quote_number")} error={e.next_quote_number} hint="Ne peut qu'augmenter." />
        <Select label="Mode de marge par défaut" name="default_margin_mode" defaultValue={v("default_margin_mode") || "markup"} error={e.default_margin_mode}
          options={[{ value: "markup", label: "Coefficient (marge sur coût d'achat)" }, { value: "margin", label: "Taux de marque (marge sur prix de vente)" }]} />
        <Input label="Taux par défaut (%)" name="default_margin_pct" type="number" step="0.01" min={0} max={99.99} defaultValue={pct} error={e.default_margin_pct} hint="Laisser vide pour le saisir à chaque devis." />
        <Input label="Taux horaire main-d'œuvre (HT, devise du devis)" name="labor_hourly_rate" type="number" step="0.01" min={0} defaultValue={v("labor_hourly_rate")} error={e.labor_hourly_rate} />
        <Input label="Frais de déplacement (HT, devise du devis)" name="travel_cost" type="number" step="0.01" min={0} defaultValue={v("travel_cost")} error={e.travel_cost} />
        <Input label="Location d'équipement (HT / jour, devise du devis)" name="rental_rate_daily" type="number" step="0.01" min={0} defaultValue={v("rental_rate_daily")} error={e.rental_rate_daily} />
        <Input label="Validité des devis (jours)" name="quote_validity_days" type="number" min={1} required defaultValue={v("quote_validity_days")} error={e.quote_validity_days} />
      </div>
      <Textarea label="Conditions de paiement" name="payment_terms" defaultValue={v("payment_terms")} error={e.payment_terms} />
      <Textarea label="Délais estimatifs" name="delay_text" defaultValue={v("delay_text")} error={e.delay_text} />
      <Textarea label="Coordonnées bancaires" name="bank_details" defaultValue={v("bank_details")} error={e.bank_details} />
      <Textarea label="Conditions générales de vente" name="terms_and_conditions" rows={8} defaultValue={v("terms_and_conditions")} error={e.terms_and_conditions} />
      <SubmitButton>Enregistrer</SubmitButton>
    </form>
  );
}

export function PdfForm({ s, allowed }: { s: Row; allowed: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(savePdfSettings, {});
  const e = state.fieldErrors ?? {};
  const v = (k: string) => String(s[k] ?? "");
  return (
    <form action={action} className={box}>
      <Feedback state={state} />
      {!allowed && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">La personnalisation du PDF est disponible à partir de la formule Pro. Le modèle classique est utilisé.</p>}
      <fieldset disabled={!allowed} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Modèle" name="pdf_template" defaultValue={v("pdf_template") || "classic"} options={[{ value: "classic", label: "Classique" }, { value: "modern", label: "Moderne" }, { value: "minimal", label: "Épuré" }]} error={e.pdf_template} />
          <Input label="Couleur d'accent" name="pdf_accent_color" type="color" defaultValue={v("pdf_accent_color") || "#16a34a"} error={e.pdf_accent_color} />
        </div>
        <Textarea label="Texte d'introduction" name="pdf_intro_text" defaultValue={v("pdf_intro_text")} error={e.pdf_intro_text} />
        <Input label="Pied de page" name="pdf_footer_text" defaultValue={v("pdf_footer_text")} error={e.pdf_footer_text} />
        <SubmitButton>Enregistrer</SubmitButton>
      </fieldset>
    </form>
  );
}

type Line = { key: string; label: string; amount?: number; vat_rate?: number; source?: string };
type Template = { id: string; name: string; connection_type: "BT" | "MT_HTA"; lines: Line[] };

export function TemplateEditor({ template, onDone }: { template?: Template; onDone: () => void }) {
  const [name, setName] = useState(template?.name ?? "");
  const [type, setType] = useState<"BT" | "MT_HTA">(template?.connection_type ?? "BT");
  const [lines, setLines] = useState<Line[]>(template?.lines ?? CONNECTION_ITEMS.BT.map(([key, label]) => ({ key, label })));
  const [err, setErr] = useState<string>();
  const [pending, start] = useTransition();
  const set = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const num = (s: string) => (s === "" ? undefined : Number(s));

  return (
    <div className={box}>
      <ErrorBox>{err}</ErrorBox>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Nom du modèle" value={name} onChange={(e) => setName(e.target.value)} />
        <Select label="Type de raccordement" value={type} disabled={!!template}
          onChange={(e) => { const t = e.target.value as "BT" | "MT_HTA"; setType(t); setLines(CONNECTION_ITEMS[t].map(([key, label]) => ({ key, label }))); }}
          options={[{ value: "BT", label: "Basse tension (BT)" }, { value: "MT_HTA", label: "Moyenne tension (HTA)" }]} />
      </div>
      <div className="space-y-2">
        {lines.map((l, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr_1.5fr_auto]">
            <input aria-label="Libellé" className="rounded-lg border border-line px-3 py-2 text-sm" value={l.label} onChange={(e) => set(i, { label: e.target.value })} />
            <input aria-label="Montant HT" placeholder="Montant HT" type="number" step="0.01" min={0} className="rounded-lg border border-line px-3 py-2 text-sm" value={l.amount ?? ""} onChange={(e) => set(i, { amount: num(e.target.value) })} />
            <input aria-label="TVA %" placeholder="TVA %" type="number" step="0.01" min={0} max={100} className="rounded-lg border border-line px-3 py-2 text-sm" value={l.vat_rate ?? ""} onChange={(e) => set(i, { vat_rate: num(e.target.value) })} />
            <select aria-label="Source" className="rounded-lg border border-line px-3 py-2 text-sm" value={l.source ?? "manual"} onChange={(e) => set(i, { source: e.target.value })}>
              {Object.entries(CONNECTION_SOURCES).map(([k, lab]) => <option key={k} value={k}>{lab}</option>)}
            </select>
            <button type="button" className={ghostCls} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>Retirer</button>
          </div>
        ))}
        <button type="button" className={ghostCls} onClick={() => setLines((ls) => [...ls, { key: `custom_${Date.now()}`, label: "" }])}>Ajouter une ligne</button>
      </div>
      <div className="flex gap-2">
        <button type="button" disabled={pending} className="rounded-lg bg-solar px-4 py-2 text-sm font-semibold text-white hover:bg-solar-dark disabled:opacity-60"
          onClick={() => start(async () => {
            const r = await saveCostTemplate(template?.id ?? null, { name, connection_type: type, lines: lines.map((l) => ({ ...l, source: l.source ?? "manual" })) });
            if (r.error) setErr(r.error); else onDone();
          })}>Enregistrer le modèle</button>
        <button type="button" className={ghostCls} onClick={onDone}>Annuler</button>
      </div>
    </div>
  );
}

export function TemplateManager({ templates, allowed }: { templates: Template[]; allowed: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Template | "new" | null>(null);
  const [err, setErr] = useState<string>();
  const [pending, start] = useTransition();
  const done = () => { setEditing(null); router.refresh(); };

  return (
    <div className="space-y-4">
      {!allowed && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Les modèles de coûts de raccordement sont disponibles avec la formule Business.</p>}
      <ErrorBox>{err}</ErrorBox>
      {editing ? <TemplateEditor template={editing === "new" ? undefined : editing} onDone={done} /> : (
        <>
          {allowed && <button type="button" className={ghostCls} onClick={() => setEditing("new")}>Nouveau modèle</button>}
          <ul className="divide-y divide-line rounded-xl border border-line bg-white">
            {!templates.length && <li className="p-4 text-sm text-gray-500">Aucun modèle.</li>}
            {templates.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-2 p-4 text-sm">
                <span><span className="font-medium">{t.name}</span> <span className="text-gray-500">· {t.connection_type === "BT" ? "BT" : "HTA"} · {t.lines.length} lignes</span></span>
                {allowed && (
                  <span className="flex gap-2">
                    <button type="button" className={ghostCls} onClick={() => setEditing(t)}>Modifier</button>
                    <button type="button" disabled={pending} className={ghostCls} onClick={() => { if (window.confirm("Supprimer ce modèle ?")) start(async () => { const r = await deleteCostTemplate(t.id); if (r.error) setErr(r.error); else router.refresh(); }); }}>Supprimer</button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
