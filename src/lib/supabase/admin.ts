import "server-only";
import { createClient } from "@supabase/supabase-js";

// Client à privilèges élevés : réservé au code serveur (webhooks, invitations, lecture de l'abonnement).
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY manquante");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) throw new Error("NEXT_PUBLIC_SUPABASE_URL manquante : définissez-la (type Config) puis redéployez sans cache de build.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
