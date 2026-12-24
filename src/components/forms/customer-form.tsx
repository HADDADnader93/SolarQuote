"use client";

import { useActionState } from "react";
import { saveCustomer } from "@/server/actions/customers";
import type { FormState } from "@/server/actions/helpers";
import { CUSTOMER_TYPES } from "@/lib/constants";
import { ErrorBox, Input, Select, SubmitButton, Textarea } from "@/components/ui/primitives";

type Customer = Partial<Record<"type" | "name" | "address" | "postal_code" | "city" | "email" | "phone" | "siret" | "notes", string | null>>;

export function CustomerForm({ id, customer }: { id: string | null; customer?: Customer }) {
  const [state, action] = useActionState<FormState, FormData>(saveCustomer.bind(null, id), {});
  const e = state.fieldErrors ?? {};
  const v = (k: keyof Customer) => state.values?.[k] ?? customer?.[k] ?? "";
  return (
    <form action={action} className="space-y-4 rounded-xl border border-line bg-white p-5 shadow-sm">
      <ErrorBox>{state.error}</ErrorBox>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Type"
          name="type"
          defaultValue={v("type") || "individual"}
          options={Object.entries(CUSTOMER_TYPES).map(([value, label]) => ({ value, label }))}
        />
        <Input label="Nom et prénom / raison sociale" name="name" required defaultValue={v("name")} error={e.name} />
        <Input label="Adresse" name="address" defaultValue={v("address")} error={e.address} />
        <Input label="Code postal" name="postal_code" inputMode="numeric" defaultValue={v("postal_code")} error={e.postal_code} />
        <Input label="Ville" name="city" defaultValue={v("city")} error={e.city} />
        <Input label="Email" name="email" type="email" defaultValue={v("email")} error={e.email} />
        <Input label="Téléphone" name="phone" type="tel" defaultValue={v("phone")} error={e.phone} />
        <Input label="SIRET (entreprises)" name="siret" inputMode="numeric" defaultValue={v("siret")} error={e.siret} />
      </div>
      <Textarea label="Informations complémentaires" name="notes" defaultValue={v("notes")} error={e.notes} />
      {!id && (
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" name="invite_portal" defaultChecked className="h-4 w-4" />
          Envoyer au client une invitation par e-mail pour accéder à son espace (nécessite un e-mail)
        </label>
      )}
      <SubmitButton>Enregistrer</SubmitButton>
    </form>
  );
}
