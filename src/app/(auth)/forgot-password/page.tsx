"use client";

import { useActionState } from "react";
import Link from "next/link";
import { requestPasswordReset } from "@/server/actions/auth";
import { AuthShell, Field, SubmitButton } from "@/components/auth/auth-ui";

export default function ForgotPasswordPage() {
  const [state, action] = useActionState(requestPasswordReset, {});
  return (
    <AuthShell title="Mot de passe oublié" error={state.error}>
      <form action={action} className="space-y-4">
        {state.message && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-700">{state.message}</p>}
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <SubmitButton>Envoyer le lien</SubmitButton>
      </form>
      <p className="mt-4 text-center text-sm">
        <Link href="/login" className="text-slate-600 hover:underline">Retour à la connexion</Link>
      </p>
    </AuthShell>
  );
}
