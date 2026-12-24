"use client";

import { useActionState } from "react";
import { saveCustomer } from "@/server/actions/customers";
import type { FormState } from "@/server/actions/helpers";
import { CUSTOMER_TYPES } from "@/lib/constants";
import { ClipboardList, MapPin, Phone, UserRound } from "lucide-react";
import { Input, Textarea } from "@/components/ui/primitives";
import { Wizard } from "@/components/ui/wizard";

type Customer = Partial<Record<"type" | "name" | "address" | "postal_code" | "city" | "email" | "phone" | "siret" | "notes", string | null>>;

export function CustomerForm({ id, customer }: { id: string | null; customer?: Customer }) {
  const [state, action] = useActionState<FormState, FormData>(saveCustomer.bind(null, id), {});
  const e = state.fieldErrors ?? {};
  const v = (k: keyof Customer) => state.values?.[k] ?? customer?.[k] ?? "";
  const type = v("type") || "individual";
  return (
    <Wizard
      action={action}
      error={state.error}
      fieldErrors={e}
      submitLabel="Enregistrer le client"
      steps={[
        {
          title: "Qui est le client ?", subtitle: "Type et nom", icon: UserRound, fields: ["type", "name"],
          content: (
            <>
              <div className="grid gap-2 sm:grid-cols-2">
                {Object.entries(CUSTOMER_TYPES).map(([value, label]) => (
                  <label key={value} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line p-3 text-sm transition hover:border-gray-300 has-[:checked]:border-solar has-[:checked]:bg-solar-soft">
                    <input type="radio" name="type" value={value} defaultChecked={type === value} /> {label}
                  </label>
                ))}
              </div>
              <Input label="Nom et prénom / raison sociale" name="name" required defaultValue={v("name")} error={e.name} />
            </>
          ),
        },
        {
          title: "Comment le joindre ?", subtitle: "E-mail et téléphone", icon: Phone, fields: ["email", "phone"],
          content: (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Email" name="email" type="email" defaultValue={v("email")} error={e.email} />
              <Input label="Téléphone" name="phone" type="tel" defaultValue={v("phone")} error={e.phone} />
            </div>
          ),
        },
        {
          title: "Où habite-t-il ?", subtitle: "Adresse postale", icon: MapPin, fields: ["address", "postal_code", "city"],
          content: (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><Input label="Adresse" name="address" defaultValue={v("address")} error={e.address} /></div>
              <Input label="Code postal" name="postal_code" inputMode="numeric" defaultValue={v("postal_code")} error={e.postal_code} />
              <Input label="Ville" name="city" defaultValue={v("city")} error={e.city} />
            </div>
          ),
        },
        {
          title: "Pour finir", subtitle: "Informations facultatives", icon: ClipboardList, fields: ["siret", "notes"],
          content: (
            <>
              <Input label="SIRET (entreprises)" name="siret" inputMode="numeric" defaultValue={v("siret")} error={e.siret} />
              <Textarea label="Informations complémentaires" name="notes" defaultValue={v("notes")} error={e.notes} />
              {!id && (
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input type="checkbox" name="invite_portal" defaultChecked className="h-4 w-4" />
                  Envoyer au client une invitation par e-mail pour accéder à son espace (nécessite un e-mail)
                </label>
              )}
            </>
          ),
        },
      ]}
    />
  );
}
