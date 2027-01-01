"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signup, type AuthState } from "@/server/actions/auth";
import { AuthShell, Field, SubmitButton } from "@/components/auth/auth-ui";

export default function SignupPage() {
  const [state, action] = useActionState<AuthState, FormData>(signup, {});
  return (
    <AuthShell title="Créer mon entreprise" error={state.error}>
      <form action={action} className="space-y-4">
        <Field label="Nom de l'entreprise" name="organizationName" autoComplete="organization" />
        <Field label="Votre nom" name="fullName" autoComplete="name" />
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <Field label="Mot de passe (10 caractères min.)" name="password" type="password" autoComplete="new-password" />
        <SubmitButton>Créer mon compte</SubmitButton>
      </form>
      <p className="mt-4 text-center text-sm text-slate-600">
        Déjà inscrit ?{" "}
        <Link href="/login" className="font-medium text-solar-dark hover:underline">
          Se connecter
        </Link>
      </p>
    </AuthShell>
  );
}
