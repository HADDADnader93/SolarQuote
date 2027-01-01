"use client";

import { useActionState, useState } from "react";
import { resetBrand, saveBrand } from "@/server/actions/settings";
import type { FormState } from "@/server/actions/helpers";
import { brandIssues, FONTS, PRESETS, RADII, tint, type Brand } from "@/lib/brand/theme";
import { DeleteForm, ErrorBox, Input, Select, SubmitButton } from "@/components/ui/primitives";

export function BrandForm({ initial, logoUrl }: { initial: Brand; logoUrl: string | null }) {
  const [state, action] = useActionState<FormState, FormData>(saveBrand, {});
  const [b, setB] = useState(initial);
  const e = state.fieldErrors ?? {};
  const issues = brandIssues(b);
  const radius = RADII[b.radius];
  const name = b.name?.trim() || "SolarQuote";

  return (
    <div className="space-y-4">
      <form action={action} className="space-y-4 rounded-xl border border-line bg-white p-5 shadow-sm">
        <ErrorBox>{state.error}</ErrorBox>
        {state.message && <p role="status" className="text-sm text-green-700">{state.message}</p>}
        <div className="flex flex-wrap gap-2" aria-label="Palettes prédéfinies">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" onClick={() => setB({ ...b, primary: p.primary, dark: p.dark })}
              className="flex items-center gap-2 rounded-full border border-line px-3 py-1 text-sm hover:bg-gray-50">
              <span className="h-4 w-4 rounded-full" style={{ background: p.primary }} />
              {p.label}
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Nom affiché dans l'application" name="brand_name" maxLength={60} value={b.name ?? ""} onChange={(ev) => setB({ ...b, name: ev.target.value })} placeholder="SolarQuote" error={e.brand_name} />
          <Input label="Slogan (barre latérale)" name="brand_tagline" maxLength={120} value={b.tagline ?? ""} onChange={(ev) => setB({ ...b, tagline: ev.target.value })} error={e.brand_tagline} />
          <Input label="Couleur principale" name="brand_primary" type="color" value={b.primary} onChange={(ev) => setB({ ...b, primary: ev.target.value })} error={e.brand_primary} />
          <Input label="Couleur de la barre latérale" name="brand_dark" type="color" value={b.dark} onChange={(ev) => setB({ ...b, dark: ev.target.value })} error={e.brand_dark} />
          <Select label="Police" name="brand_font" value={b.font} onChange={(ev) => setB({ ...b, font: ev.target.value as Brand["font"] })}
            options={Object.entries(FONTS).map(([value, f]) => ({ value, label: f.label }))} error={e.brand_font} />
          <Select label="Arrondi des composants" name="brand_radius" value={b.radius} onChange={(ev) => setB({ ...b, radius: ev.target.value as Brand["radius"] })}
            options={Object.entries(RADII).map(([value, r]) => ({ value, label: r.label }))} error={e.brand_radius} />
        </div>
        {issues.map((i) => <p key={i} role="alert" className="text-sm text-amber-700">{i}</p>)}
        <p className="text-xs text-slate-500">Le logo se règle dans l&apos;onglet « Entreprise » ; il apparaît dans la barre latérale et sur les devis.</p>
        <SubmitButton>Enregistrer</SubmitButton>
      </form>

      <div className="rounded-xl border border-line bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold">Aperçu</h2>
        <div className="flex overflow-hidden rounded-xl border border-line" style={{ fontFamily: FONTS[b.font].stack }}>
          <div className="w-44 space-y-2 p-3 text-sm text-white" style={{ background: b.dark }}>
            <div className="flex items-center gap-2 font-semibold">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {logoUrl && <img src={logoUrl} alt="" className="h-6 w-6 rounded bg-white/90 object-contain" />}
              <span className="truncate">{name}</span>
            </div>
            <div className="bg-white/15 px-2 py-1" style={{ borderRadius: radius.lg }}>Tableau de bord</div>
            <div className="px-2 py-1 text-white/80">Clients</div>
          </div>
          <div className="flex-1 space-y-3 p-4" style={{ background: tint(b.primary, 0.92) }}>
            <div className="bg-white p-3 text-sm shadow-sm" style={{ borderRadius: radius.xl }}>Carte exemple</div>
            <span className="inline-block px-4 py-2 text-sm font-semibold text-white" style={{ background: b.primary, borderRadius: radius.lg }}>Bouton principal</span>
          </div>
        </div>
      </div>
      <DeleteForm action={resetBrand} label="Réinitialiser l'apparence par défaut" confirm="Revenir aux couleurs et au nom par défaut ?" />
    </div>
  );
}
