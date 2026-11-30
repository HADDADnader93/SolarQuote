"use client";

import { useActionState } from "react";
import { saveSupplier } from "@/server/actions/suppliers";
import type { FormState } from "@/server/actions/helpers";
import { ErrorBox, Input, SubmitButton, Textarea } from "@/components/ui/primitives";

export function SupplierForm({ id, supplier }: { id: string | null; supplier?: Record<string, string | null> }) {
  const [state, action] = useActionState<FormState, FormData>(saveSupplier.bind(null, id), {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4 rounded-xl border border-line bg-white p-5 shadow-sm">
      <ErrorBox>{state.error}</ErrorBox>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Nom" name="name" required defaultValue={supplier?.name ?? ""} error={e.name} />
        <Input label="Email" name="email" type="email" defaultValue={supplier?.email ?? ""} error={e.email} />
        <Input label="Téléphone" name="phone" type="tel" defaultValue={supplier?.phone ?? ""} error={e.phone} />
      </div>
      <Textarea label="Notes" name="notes" defaultValue={supplier?.notes ?? ""} error={e.notes} />
      <SubmitButton>Enregistrer</SubmitButton>
    </form>
  );
}
