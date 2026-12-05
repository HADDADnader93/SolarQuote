import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

type Admin = ReturnType<typeof createAdminClient>;

export function inviteRedirect() {
  return `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback?next=/set-password`;
}

// Renvoie un lien d'accès : invitation si le compte n'a jamais été activé, sinon lien de définition du mot de passe.
export async function sendAccessLink(admin: Admin, authUserId: string): Promise<{ error?: string }> {
  const { data, error } = await admin.auth.admin.getUserById(authUserId);
  if (error || !data.user?.email) return { error: "Compte de connexion introuvable." };
  const email = data.user.email;
  const redirectTo = inviteRedirect();
  const r = data.user.email_confirmed_at
    ? await admin.auth.resetPasswordForEmail(email, { redirectTo })
    : await admin.auth.admin.inviteUserByEmail(email, { redirectTo });
  if (r.error) {
    if (/rate limit/i.test(r.error.message)) return { error: "Limite d'envoi d'e-mails atteinte : patientez quelques minutes." };
    return { error: `Envoi impossible : ${r.error.message}` };
  }
  return {};
}
