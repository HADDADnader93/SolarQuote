"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Les liens Supabase (invitation, mot de passe) renvoient les jetons dans le fragment d'URL, illisible côté serveur.
export default function CallbackPage() {
  const [error, setError] = useState<string>();
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    const next = query.get("next") ?? "/set-password";
    const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/set-password";
    const supabase = createClient();
    const done = (e: { message: string } | null) => (e ? setError(e.message) : window.location.replace(safeNext));

    const reason = hash.get("error_description") ?? query.get("error_description");
    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    const code = query.get("code");
    const token_hash = query.get("token_hash");
    const type = query.get("type");

    if (reason) Promise.resolve().then(() => setError(reason.replace(/\+/g, " ")));
    else if (access_token && refresh_token) supabase.auth.setSession({ access_token, refresh_token }).then(({ error: e }) => done(e));
    else if (code) supabase.auth.exchangeCodeForSession(code).then(({ error: e }) => done(e));
    else if (token_hash && type) supabase.auth.verifyOtp({ type: type as "invite", token_hash }).then(({ error: e }) => done(e));
    else Promise.resolve().then(() => setError("Aucun jeton dans le lien (adresse de redirection non autorisée dans Supabase, ou lien déjà utilisé)."));
  }, []);
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 p-4 text-sm text-slate-600">
      {error ? (
        <>
          <p className="max-w-md text-center text-red-700">Lien invalide : {error}</p>
          <a href="/login" className="underline">Retour à la connexion</a>
        </>
      ) : "Validation du lien…"}
    </main>
  );
}
