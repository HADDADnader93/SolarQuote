"use client";

import { useActionState } from "react";
import { setPassword, type AuthState } from "@/server/actions/auth";
import { AuthShell, Field, SubmitButton } from "@/components/auth/auth-ui";

export default function SetPasswordPage() {
  const [state, action] = useActionState<AuthState, FormData>(setPassword, {});
  return (
    <AuthShell title="Choisissez votre mot de passe" error={state.error}>
      <form action={action} className="space-y-4">
        <Field label="Nouveau mot de passe (10 caractères min.)" name="password" type="password" autoComplete="new-password" />
        <Field label="Confirmation" name="confirm" type="password" autoComplete="new-password" />
        <SubmitButton>Enregistrer</SubmitButton>
      </form>
    </AuthShell>
  );
}
