"use client";

import { useActionState } from "react";
import { saveProduct } from "@/server/actions/products";
import type { FormState } from "@/server/actions/helpers";
import { PRODUCT_CATEGORIES } from "@/lib/constants";
import { ErrorBox, Input, Select, SubmitButton, Textarea } from "@/components/ui/primitives";

type Product = Record<string, string | number | null | undefined>;

export function ProductForm({ id, product, suppliers }: { id: string | null; product?: Product; suppliers: { id: string; name: string }[] }) {
  const [state, action] = useActionState<FormState, FormData>(saveProduct.bind(null, id), {});
  const e = state.fieldErrors ?? {};
  const v = (k: string) => (state.values?.[k] ?? product?.[k] ?? "") as string | number;
  return (
    <form action={action} className="space-y-4 rounded-xl border border-line bg-white p-5 shadow-sm">
      <ErrorBox>{state.error}</ErrorBox>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Nom" name="name" required defaultValue={v("name")} error={e.name} />
        <Select
          label="Catégorie"
          name="category"
          required
          defaultValue={v("category")}
          placeholder="Choisir…"
          error={e.category}
          options={PRODUCT_CATEGORIES.map((c) => ({ value: c, label: c }))}
        />
        <Input label="Marque" name="brand" defaultValue={v("brand")} error={e.brand} />
        <Input label="Référence" name="reference" defaultValue={v("reference")} error={e.reference} />
        <Select
          label="Fournisseur"
          name="supplier_id"
          defaultValue={v("supplier_id")}
          placeholder="Aucun"
          options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
        />
        <Input label="Unité" name="unit" required defaultValue={v("unit") || "unité"} error={e.unit} />
        <Input label="Prix d'achat HT" name="purchase_price_ht" type="number" step="0.0001" min="0" required defaultValue={v("purchase_price_ht")} error={e.purchase_price_ht} />
        <Input label="Prix de vente HT (facultatif)" name="sale_price_ht" type="number" step="0.0001" min="0" defaultValue={v("sale_price_ht")} error={e.sale_price_ht} />
        <Input
          label="TVA applicable (%)"
          name="vat_rate"
          type="number"
          step="0.01"
          min="0"
          max="100"
          required
          defaultValue={v("vat_rate")}
          error={e.vat_rate}
          hint="Taux à renseigner selon les règles fiscales applicables au produit et au projet."
        />
        <Input label="Fiche technique (PDF, 10 Mo max)" name="datasheet" type="file" accept="application/pdf" error={e.datasheet} />
      </div>
      <Textarea label="Description" name="description" defaultValue={v("description")} error={e.description} />
      <p className="text-xs text-gray-500">Modifier un prix n&apos;affecte pas les devis déjà créés : chaque devis conserve son propre instantané.</p>
      <SubmitButton>Enregistrer</SubmitButton>
    </form>
  );
}
