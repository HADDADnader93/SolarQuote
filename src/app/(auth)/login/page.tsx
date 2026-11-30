"use client";

import { useActionState } from "react";
import Link from "next/link";
import { login, type AuthState } from "@/server/actions/auth";
import { AuthShell, Field, SubmitButton } from "@/components/auth/auth-ui";

export default function LoginPage() {
  const [state, action] = useActionState<AuthState, FormData>(login, {});
  return (
    <AuthShell title="Connexion" error={state.error}>
      <form action={action} className="space-y-4">
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <Field label="Mot de passe" name="password" type="password" autoComplete="current-password" />
        <SubmitButton>Se connecter</SubmitButton>
      </form>
      <p className="mt-4 text-center text-sm text-gray-600">
        Pas encore de compte ?{" "}
        <Link href="/signup" className="font-medium text-solar-dark hover:underline">
          Créer mon entreprise
        </Link>
      </p>
    </AuthShell>
  );
}
