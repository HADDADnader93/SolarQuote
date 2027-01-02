"use client";

import { useActionState } from "react";
import { saveProduct } from "@/server/actions/products";
import type { FormState } from "@/server/actions/helpers";
import { PRODUCT_CATEGORIES } from "@/lib/constants";
import { Boxes, Euro, FileText, Package } from "lucide-react";
import { Input, Select, Textarea } from "@/components/ui/primitives";
import { Wizard } from "@/components/ui/wizard";

type Product = Record<string, string | number | null | undefined>;

export function ProductForm({ id, product, suppliers }: { id: string | null; product?: Product; suppliers: { id: string; name: string }[] }) {
  const [state, action] = useActionState<FormState, FormData>(saveProduct.bind(null, id), {});
  const e = state.fieldErrors ?? {};
  const v = (k: string) => (state.values?.[k] ?? product?.[k] ?? "") as string | number;
  return (
    <Wizard
      action={action}
      error={state.error}
      fieldErrors={e}
      submitLabel="Enregistrer le produit"
      steps={[
        {
          title: "Identification", subtitle: "Désignation, catégorie et fournisseur", icon: Package, fields: ["name", "category", "brand", "reference", "supplier_id"], recap: [{ name: "name", label: "Désignation" }, { name: "category", label: "Catégorie" }, { name: "brand", label: "Marque" }, { name: "reference", label: "Référence" }, { name: "supplier_id", label: "Fournisseur" }], 
          content: (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><Input label="Nom" name="name" required defaultValue={v("name")} error={e.name} /></div>
              <Select label="Catégorie" name="category" required defaultValue={v("category")} placeholder="Choisir…" error={e.category} options={PRODUCT_CATEGORIES.map((c) => ({ value: c, label: c }))} />
              <Input label="Marque" name="brand" defaultValue={v("brand")} error={e.brand} />
              <Input label="Référence" name="reference" defaultValue={v("reference")} error={e.reference} />
              <Select label="Fournisseur" name="supplier_id" defaultValue={v("supplier_id")} placeholder="Aucun" options={suppliers.map((s) => ({ value: s.id, label: s.name }))} />
            </div>
          ),
        },
        {
          title: "Tarification", subtitle: "Unité, prix et TVA", icon: Euro, fields: ["unit", "purchase_price_ht", "sale_price_ht", "vat_rate", "power_w", "area_m2"], recap: [{ name: "area_m2", label: "Surface unitaire (m²)" }, { name: "power_w", label: "Puissance (W)" }, { name: "unit", label: "Unité" }, { name: "purchase_price_ht", label: "Prix d'achat HT" }, { name: "sale_price_ht", label: "Prix de vente HT" }, { name: "vat_rate", label: "TVA (%)" }], 
          content: (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Puissance nominale (W)" name="power_w" type="number" step="any" min="0" defaultValue={v("power_w")} error={e.power_w} hint="Panneaux : Wc. Onduleurs / batteries : puissance en W (ex. 5000 pour 5 kW). Sert à pré-remplir les projets." />
                <Input label="Surface unitaire (m²)" name="area_m2" type="number" step="any" min="0" defaultValue={v("area_m2")} error={e.area_m2} hint="Panneaux : longueur × largeur (ex. 1,134 × 1,722 = 1,95). Sert à estimer le nombre de panneaux." />
                <Input label="Unité" name="unit" required defaultValue={v("unit") || "unité"} error={e.unit} />
                <Input label="Prix d'achat HT" name="purchase_price_ht" type="number" step="0.0001" min="0" required defaultValue={v("purchase_price_ht")} error={e.purchase_price_ht} />
                <Input label="Prix de vente HT (facultatif)" name="sale_price_ht" type="number" step="0.0001" min="0" defaultValue={v("sale_price_ht")} error={e.sale_price_ht} />
                <Input label="TVA applicable (%)" name="vat_rate" type="number" step="0.01" min="0" max="100" required defaultValue={v("vat_rate")} error={e.vat_rate} hint="Taux à renseigner selon les règles fiscales applicables au produit et au projet." />
              </div>
              <p className="text-xs text-gray-500">Modifier un prix n&apos;affecte pas les devis déjà créés : chaque devis conserve son propre instantané.</p>
            </>
          ),
        },
        {
          title: "Stock", subtitle: "Suivi facultatif et seuil d'alerte", icon: Boxes, fields: ["stock_qty", "stock_alert_qty"], recap: [{ name: "stock_qty", label: "Stock initial" }, { name: "stock_alert_qty", label: "Seuil d'alerte" }],
          content: (
            <>
              <label className="flex items-center gap-2 text-sm font-medium text-gray-800">
                <input type="checkbox" name="track_stock" defaultChecked={Boolean(product?.track_stock)} className="h-4 w-4 accent-amber-500" />
                Suivre le stock de ce produit
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                {id ? (
                  <p className="text-sm text-gray-600 sm:col-span-2">Stock actuel : <strong>{Number(product?.stock_qty ?? 0)} {product?.unit}</strong>. Utilisez le panneau « Stock » ci-dessous pour une entrée ou une sortie.</p>
                ) : (
                  <Input label="Stock initial" name="stock_qty" type="number" step="0.001" defaultValue={v("stock_qty")} error={e.stock_qty} />
                )}
                <Input label="Seuil d'alerte" name="stock_alert_qty" type="number" step="0.001" min="0" defaultValue={v("stock_alert_qty")} error={e.stock_alert_qty} hint="Avertit quand le stock tombe à ce niveau ou en dessous." />
              </div>
              <p className="text-xs text-gray-500">Le stock diminue automatiquement à l&apos;acceptation d&apos;un devis. Rien n&apos;est jamais bloqué : un simple avertissement signale le matériel manquant.</p>
            </>
          ),
        },
        {
          title: "Documentation", subtitle: "Description et fiche technique", icon: FileText, fields: ["description", "datasheet"], recap: [{ name: "description", label: "Description" }, { name: "datasheet", label: "Fiche technique" }], 
          content: (
            <>
              <Textarea label="Description" name="description" defaultValue={v("description")} error={e.description} />
              <Input label="Fiche technique (PDF, 10 Mo max)" name="datasheet" type="file" accept="application/pdf" error={e.datasheet} />
            </>
          ),
        },
      ]}
    />
  );
}
