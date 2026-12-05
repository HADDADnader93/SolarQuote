"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Les liens Supabase (invitation, mot de passe) renvoient les jetons dans le fragment d'URL, illisible côté serveur.
export default function CallbackPage() {
  const [error, setError] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const access_token = params.get("access_token");
    const refresh_token = params.get("refresh_token");
    const next = new URLSearchParams(window.location.search).get("next") ?? "/set-password";
    const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/set-password";
    if (!access_token || !refresh_token) {
      window.location.replace("/login?error=invalid-link");
      return;
    }
    createClient()
      .auth.setSession({ access_token, refresh_token })
      .then(({ error: e }) => {
        if (e) setError(true);
        else window.location.replace(safeNext);
      });
  }, []);
  return (
    <main className="flex min-h-screen items-center justify-center p-4 text-sm text-gray-600">
      {error ? <a href="/login?error=invalid-link" className="underline">Lien invalide ou expiré — retour à la connexion</a> : "Validation du lien…"}
    </main>
  );
}
