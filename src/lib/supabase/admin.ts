import "server-only";
import { createClient } from "@supabase/supabase-js";

// Client à privilèges élevés : réservé au code serveur (webhooks, invitations, lecture de l'abonnement).
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY manquante");
  assertServiceKey(key);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) throw new Error("NEXT_PUBLIC_SUPABASE_URL manquante : définissez-la (type Config) puis redéployez sans cache de build.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// Une clé publique collée par erreur ici donne des lectures vides (RLS) et donc de faux « 404 » : on échoue explicitement.
function assertServiceKey(key: string) {
  const bad = new Error("SUPABASE_SERVICE_ROLE_KEY n'est pas une clé de service (clé publique/anon détectée) : collez la clé service_role ou sb_secret_… de Supabase › Project Settings › API Keys.");
  if (key.startsWith("sb_publishable_")) throw bad;
  if (key.startsWith("eyJ")) {
    try {
      const role = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role;
      if (role !== "service_role") throw bad;
    } catch (e) {
      if (e === bad) throw e;
    }
  }
}
