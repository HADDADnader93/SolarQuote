"use client";

import { stockWarnings, warningText } from "@/lib/stock";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { Plus, Trash2 } from "lucide-react";
import { COST_CATEGORIES, type CostCategory } from "@/lib/quote/engine";
import { CONNECTION_SOURCES } from "@/lib/quote/connection";
import { liveSummary, toPayload, type QuoteFormValues } from "@/lib/quote/form";
import { CURRENCIES, money } from "@/lib/constants";
import { saveQuote } from "@/server/actions/quotes";
import { ErrorBox, buttonCls, smallCls } from "@/components/ui/primitives";

type Product = { id: string; name: string; brand: string | null; reference: string | null; unit: string; purchase_price_ht: number; vat_rate: number; track_stock: boolean; stock_qty: number; stock_alert_qty: number };
type Template = { id: string; name: string; lines: { key: string; label: string; amount?: number; vat_rate?: number; source?: string }[] };

type Props = {
  projectId: string;
  quoteId?: string;
  newVersion: boolean;
  defaults: QuoteFormValues;
  products: Product[];
  templates: Template[];
  rates: { labor?: number; travel?: number; rental?: number };
  advancedMargins: boolean;
  advancedConnection: boolean;
};

const num = (v: unknown) => (v === "" || v == null || Number.isNaN(Number(v)) ? undefined : Number(v));
const input = "w-full rounded-md border border-line bg-white px-2 py-1.5 text-sm focus:border-solar focus:outline-none focus:ring-1 focus:ring-solar/40";

export function QuoteEditor({ projectId, quoteId, newVersion, defaults, products, templates, rates, advancedMargins, advancedConnection }: Props) {
  const { register, control, handleSubmit, setValue, getValues } = useForm<QuoteFormValues>({ defaultValues: defaults });
  const lines = useFieldArray({ control, name: "lines" });
  const connection = useFieldArray({ control, name: "connection" });
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const values = useWatch({ control }) as QuoteFormValues;
  const eur = (v: number | string | null | undefined) => money(v, values.currency ?? defaults.currency);
  const summary = useMemo(() => liveSummary({ ...defaults, ...values, lines: values.lines ?? [], connection: values.connection ?? [], category_margin_pct: values.category_margin_pct ?? {} }), [values, defaults]);

  const stockIssues = useMemo(() => stockWarnings((values.lines ?? []).map((l) => ({ product_id: l?.product_id, quantity: Number(l?.quantity) || 0 })), products), [values.lines, products]);

  // Un produit (ou un poste prédéfini) déjà présent dans le devis voit sa quantité augmenter au lieu d'ajouter une ligne.
  const addLine = (l: Partial<QuoteFormValues["lines"][number]> = {}) => {
    const current = getValues("lines") ?? [];
    const idx = l.product_id
      ? current.findIndex((x) => x.product_id === l.product_id)
      : l.label
        ? current.findIndex((x) => !x.product_id && x.category === l.category && (x.label === l.label || (l.category !== "material" && x.unit === l.unit)))
        : -1;
    if (idx >= 0) {
      const q = Number(current[idx].quantity);
      setValue(`lines.${idx}.quantity`, (Number.isFinite(q) ? q : 0) + Number(l.quantity ?? 1), { shouldDirty: true });
      return;
    }
    lines.append({ category: "material", label: "", quantity: 1, unit: "unité", ...l });
  };

  const onSubmit = handleSubmit(async (v) => {
    setError(undefined);
    const { payload, errors } = toPayload(v, { quoteId, projectId, newVersion });
    if (errors.length) return setError(errors.join(" · "));
    setSaving(true);
    try {
      const res = await saveQuote(payload);
      if (res?.error) setError(res.error);
      else if (res?.redirectTo) {
        router.push(res.redirectTo);
        return;
      }
    } catch {
      setError("L'enregistrement a échoué (connexion ou serveur). Vos données sont conservées : réessayez.");
    } finally {
      setSaving(false);
    }
  });

  function applyTemplate(id: string) {
    const t = templates.find((x) => x.id === id);
    if (!t) return;
    const current = getValues("connection");
    t.lines.forEach((tl) => {
      const idx = current.findIndex((c) => c.key === tl.key);
      const row = { amount: tl.amount, vat_rate: tl.vat_rate, source: (tl.source as keyof typeof CONNECTION_SOURCES) ?? "manual" };
      if (idx >= 0) {
        setValue(`connection.${idx}.amount`, row.amount);
        setValue(`connection.${idx}.vat_rate`, row.vat_rate);
        setValue(`connection.${idx}.source`, row.source);
      } else {
        connection.append({ key: tl.key, label: tl.label, ...row });
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <Panel title="Paramètres du devis">
          <div className="grid gap-3 sm:grid-cols-5">
            <Labeled label="Devise du devis">
              <select className={input} {...register("currency")}>
                {Object.entries(CURRENCIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </Labeled>
            <Labeled label="Valable jusqu'au"><input type="date" required className={input} {...register("valid_until", { required: true })} /></Labeled>
            <Labeled label="Mode de rentabilité">
              <select className={input} {...register("mode")}>
                <option value="markup">Marge sur coût de revient</option>
                <option value="margin" disabled={!advancedMargins}>Taux de marque sur prix de vente{advancedMargins ? "" : " (Pro)"}</option>
              </select>
            </Labeled>
            <Labeled label="Marge par défaut (%)"><input type="number" step="0.01" min="0" className={input} {...register("default_margin_pct", { setValueAs: num })} /></Labeled>
            <Labeled label="TVA par défaut des nouvelles lignes (%)"><input type="number" step="0.01" min="0" max="100" className={input} {...register("default_vat", { setValueAs: num })} /></Labeled>
          </div>
          <p className="mt-2 text-xs text-gray-500">Aucun taux n&apos;est prérempli : renseignez la marge et la TVA applicables à ce projet.</p>
        </Panel>

        <Panel title="Lignes du devis">
          <div className="scroll-shadow overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="text-left text-xs uppercase text-gray-500">
                <tr>
                  <th className="pb-2 pr-2">Catégorie</th><th className="pb-2 pr-2">Libellé</th><th className="pb-2 pr-2 w-20">Qté</th>
                  <th className="pb-2 pr-2 w-20">Unité</th><th className="pb-2 pr-2 w-28">Coût unit. HT</th>
                  <th className="pb-2 pr-2 w-20">Marge %</th><th className="pb-2 pr-2 w-20">Remise %</th><th className="pb-2 pr-2 w-20">TVA %</th>
                  <th className="pb-2 pr-2 w-28 text-right">Total HT</th><th className="w-8" />
                </tr>
              </thead>
              <tbody>
                {lines.fields.map((f, i) => (
                  <tr key={f.id} className="align-top">
                    <td className="pr-2 pb-2">
                      <select className={input} aria-label="Catégorie" {...register(`lines.${i}.category`)}>
                        {Object.entries(COST_CATEGORIES).filter(([k]) => k !== "connection").map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                      </select>
                    </td>
                    <td className="pr-2 pb-2"><input className={input} aria-label="Libellé" {...register(`lines.${i}.label`)} /></td>
                    <td className="pr-2 pb-2"><input type="number" step="any" min="0" className={input} aria-label="Quantité" {...register(`lines.${i}.quantity`, { setValueAs: num })} /></td>
                    <td className="pr-2 pb-2"><input className={input} aria-label="Unité" {...register(`lines.${i}.unit`)} /></td>
                    <td className="pr-2 pb-2"><input type="number" step="any" min="0" className={input} aria-label="Coût unitaire HT" {...register(`lines.${i}.unit_cost_ht`, { setValueAs: num })} /></td>
                    <td className="pr-2 pb-2"><input type="number" step="any" min="0" disabled={!advancedMargins} title={advancedMargins ? "Remplace la marge de catégorie" : "Formule Pro requise"} className={input} aria-label="Marge de la ligne" {...register(`lines.${i}.margin_pct`, { setValueAs: num })} /></td>
                    <td className="pr-2 pb-2"><input type="number" step="any" min="0" max="100" className={input} aria-label="Remise" {...register(`lines.${i}.discount_pct`, { setValueAs: num })} /></td>
                    <td className="pr-2 pb-2"><input type="number" step="any" min="0" max="100" className={input} aria-label="TVA" placeholder={values.default_vat?.toString() ?? ""} {...register(`lines.${i}.vat_rate`, { setValueAs: num })} /></td>
                    <td className="pr-2 pb-2 pt-2 text-right tabular-nums">{summaryLine(summary, values, i, eur)}</td>
                    <td className="pb-2"><button type="button" onClick={() => lines.remove(i)} className="rounded-lg p-1.5 text-gray-500 transition hover:bg-red-50 hover:text-red-600" aria-label="Supprimer la ligne"><Trash2 className="h-4 w-4" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {stockIssues.length > 0 && (
            <div role="status" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-semibold">Attention au stock (vous pouvez tout de même enregistrer)</p>
              <ul className="mt-1 list-disc pl-5">{stockIssues.map((w) => <li key={w.productId}>{warningText(w)}</li>)}</ul>
            </div>
          )}
          {lines.fields.length === 0 && <p className="py-4 text-center text-sm text-gray-500">Aucune ligne. Ajoutez du matériel, de la main-d&apos;œuvre ou d&apos;autres coûts.</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => addLine()} className={smallCls}><Plus className="h-4 w-4" /> Ligne libre</button>
            <select aria-label="Ajouter un produit du catalogue" value="" onChange={(e) => {
              const p = products.find((x) => x.id === e.target.value);
              if (p) addLine({ label: [p.name, p.brand, p.reference].filter(Boolean).join(" · "), unit: p.unit, unit_cost_ht: p.purchase_price_ht, vat_rate: p.vat_rate, product_id: p.id });
            }} className="rounded-lg border border-line bg-white px-3 py-1.5 text-sm">
              <option value="">+ Produit du catalogue…</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}{p.brand ? ` — ${p.brand}` : ""}</option>)}
            </select>
            {rates.labor !== undefined && <button type="button" onClick={() => addLine({ category: "labor", label: "Main-d'œuvre", unit: "h", unit_cost_ht: rates.labor })} className={smallCls}>+ Main-d&apos;œuvre ({eur(rates.labor)}/h)</button>}
            {rates.travel !== undefined && <button type="button" onClick={() => addLine({ category: "transport", label: "Frais de déplacement", unit: "forfait", unit_cost_ht: rates.travel })} className={smallCls}>+ Déplacement ({eur(rates.travel)})</button>}
            {rates.rental !== undefined && <button type="button" onClick={() => addLine({ category: "equipment_rental", label: "Location d'engin", unit: "jour", unit_cost_ht: rates.rental })} className={smallCls}>+ Location ({eur(rates.rental)}/jour)</button>}
          </div>
        </Panel>

        <Panel title="Raccordement électrique">
          <p className="mb-3 text-sm text-gray-600">Renseignez uniquement les montants issus de vos études ou des propositions reçues. Un poste laissé vide est exclu du devis.</p>
          {templates.length > 0 && advancedConnection && (
            <select aria-label="Appliquer une grille" value="" onChange={(e) => applyTemplate(e.target.value)} className="mb-3 rounded-lg border border-line bg-white px-3 py-1.5 text-sm">
              <option value="">Appliquer une grille de coûts…</option>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          )}
          <div className="space-y-2">
            {connection.fields.map((f, i) => (
              <div key={f.id} className="grid items-end gap-2 sm:grid-cols-[1.4fr_120px_90px_1fr_1fr_auto]">
                <Labeled label={i === 0 ? "Poste" : ""}><input className={input} aria-label="Poste" {...register(`connection.${i}.label`)} /></Labeled>
                <Labeled label={i === 0 ? "Montant HT" : ""}><input type="number" step="any" min="0" className={input} aria-label="Montant HT" {...register(`connection.${i}.amount`, { setValueAs: num })} /></Labeled>
                <Labeled label={i === 0 ? "TVA %" : ""}><input type="number" step="any" min="0" max="100" className={input} aria-label="TVA" {...register(`connection.${i}.vat_rate`, { setValueAs: num })} /></Labeled>
                <Labeled label={i === 0 ? "Source" : ""}>
                  <select className={input} aria-label="Source" {...register(`connection.${i}.source`)}>
                    {Object.entries(CONNECTION_SOURCES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                </Labeled>
                <Labeled label={i === 0 ? "Référence / note" : ""}><input className={input} aria-label="Note" {...register(`connection.${i}.notes`)} /></Labeled>
                <button type="button" onClick={() => connection.remove(i)} className="mb-1 rounded-lg p-1.5 text-gray-500 transition hover:bg-red-50 hover:text-red-600" aria-label="Supprimer le poste"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => connection.append({ key: `custom-${Date.now()}`, label: "", source: "manual" })} className={`mt-3 ${smallCls}`}><Plus className="h-4 w-4" /> Ajouter un poste</button>
        </Panel>

        {advancedMargins && (
          <Panel title="Marges par catégorie (optionnel)">
            <p className="mb-3 text-xs text-gray-500">Une marge de catégorie remplace la marge par défaut ; une marge de ligne remplace celle de la catégorie.</p>
            <div className="grid gap-3 sm:grid-cols-3">
              {Object.entries(COST_CATEGORIES).map(([k, l]) => (
                <Labeled key={k} label={`${l} (%)`}><input type="number" step="0.01" min="0" className={input} {...register(`category_margin_pct.${k as CostCategory}`, { setValueAs: num })} /></Labeled>
              ))}
            </div>
          </Panel>
        )}

        <Panel title="Notes internes">
          <textarea rows={2} className={input} aria-label="Notes" {...register("notes")} />
        </Panel>
      </div>

      <aside className="xl:sticky xl:top-4 xl:self-start">
        <div className="space-y-3 rounded-xl border border-line bg-white p-5 shadow-sm">
          <h2 className="font-medium">Récapitulatif financier</h2>
          {summary.error && <p role="alert" className="text-sm text-red-700">{summary.error}</p>}
          {summary.totals && (
            <dl className="space-y-1 text-sm">
              {Object.entries(summary.totals.costByCategory).map(([k, v]) => (
                <Row key={k} label={COST_CATEGORIES[k as CostCategory]} value={eur(v)} muted />
              ))}
              <Row label="Coût de revient" value={eur(summary.totals.totalCost)} strong />
              <Row label="Remises" value={`− ${eur(summary.totals.totalDiscount)}`} muted />
              <Row label="Prix de vente HT" value={eur(summary.totals.totalHt)} strong />
              {summary.totals.vatByRate.map((v) => <Row key={v.rate} label={`TVA ${v.rate} % sur ${eur(v.base)}`} value={eur(v.vat)} muted />)}
              <Row label="Prix de vente TTC" value={eur(summary.totals.totalTtc)} strong />
              <div className="mt-2 border-t border-line pt-2" />
              <Row label="Marge" value={eur(summary.totals.marginAmount)} muted />
              <Row label="Marge sur coût" value={`${(summary.totals.marginOnCostRate * 100).toFixed(1)} %`} muted />
              <Row label="Taux de marque" value={`${(summary.totals.markRate * 100).toFixed(1)} %`} muted />
            </dl>
          )}
          {summary.warnings.length > 0 && <p className="text-xs text-amber-700">{summary.warnings.join(" · ")}</p>}
          <ErrorBox>{error}</ErrorBox>
          <button type="submit" disabled={saving} className={`${buttonCls} w-full justify-center`}>
            {saving ? "Enregistrement…" : newVersion ? "Enregistrer comme nouvelle version" : "Enregistrer le devis"}
          </button>
        </div>
      </aside>
    </form>
  );
}

function summaryLine(summary: ReturnType<typeof liveSummary>, values: QuoteFormValues, index: number, eur: (v: number) => string) {
  // Les lignes invalides sont exclues du calcul : on retrouve l'index parmi les lignes valides.
  const validBefore = (values.lines ?? []).slice(0, index + 1).filter((l) => l.quantity !== undefined && l.unit_cost_ht !== undefined && l.label?.trim() && (l.vat_rate ?? values.default_vat) !== undefined);
  const self = values.lines?.[index];
  const ok = self && self.quantity !== undefined && self.unit_cost_ht !== undefined && self.label?.trim() && (self.vat_rate ?? values.default_vat) !== undefined;
  if (!ok) return "—";
  const r = summary.lines[validBefore.length - 1];
  return r ? eur(r.saleHt) : "—";
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-white p-5 shadow-sm">
      <h2 className="mb-3 font-medium">{title}</h2>
      {children}
    </section>
  );
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-xs font-medium text-gray-600">
      {label && <span className="mb-1 block">{label}</span>}
      {children}
    </label>
  );
}

function Row({ label, value, strong, muted }: { label: string; value: string; strong?: boolean; muted?: boolean }) {
  return (
    <div className={`flex justify-between gap-2 ${strong ? "font-semibold" : ""} ${muted ? "text-gray-600" : ""}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
