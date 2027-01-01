"use client";

import { Suspense, useActionState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { login, type AuthState } from "@/server/actions/auth";
import { AuthShell, Field, SubmitButton } from "@/components/auth/auth-ui";

const LINK_ERRORS: Record<string, string> = {
  "invalid-link": "Lien invalide ou expiré. Demandez une nouvelle invitation.",
  "no-organization": "Ce compte n'est rattaché à aucune entreprise.",
};

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const [state, action] = useActionState<AuthState, FormData>(login, {});
  const params = useSearchParams();
  const code = params.get("error");
  const next = params.get("next") ?? "";
  const error = state.error ?? (code ? LINK_ERRORS[code] : undefined);
  return (
    <AuthShell title="Connexion" error={error}>
      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={next} />
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <Field label="Mot de passe" name="password" type="password" autoComplete="current-password" />
        <SubmitButton>Se connecter</SubmitButton>
      </form>
      <p className="mt-3 text-center text-sm">
        <Link href="/forgot-password" className="text-slate-600 hover:underline">
          Mot de passe oublié ?
        </Link>
      </p>
      <p className="mt-4 text-center text-sm text-slate-600">
        Pas encore de compte ?{" "}
        <Link href="/signup" className="font-medium text-solar-dark hover:underline">
          Créer mon entreprise
        </Link>
      </p>
    </AuthShell>
  );
}
