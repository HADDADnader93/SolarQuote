"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { homePath } from "@/lib/auth/home";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { error?: string };

const loginSchema = z.object({
  email: z.email("Email invalide"),
  password: z.string().min(1, "Mot de passe requis"),
});

const signupSchema = z.object({
  organizationName: z.string().trim().min(2, "Nom d'entreprise requis").max(200),
  fullName: z.string().trim().min(2, "Nom requis").max(200),
  email: z.email("Email invalide"),
  password: z.string().min(10, "10 caractères minimum").max(200),
});

export async function login(_: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "Identifiants incorrects" };

  // Finalise l'entreprise si l'inscription attendait la confirmation de l'email.
  const { data: user } = await supabase.auth.getUser();
  const meta = user.user?.user_metadata as { organization_name?: string; full_name?: string } | undefined;
  const { count } = await supabase.from("profiles").select("id", { count: "exact", head: true });
  if (!count && meta?.organization_name) {
    await supabase.rpc("create_organization", {
      org_name: meta.organization_name,
      member_name: meta.full_name ?? "",
    });
  }
  const home = await homePath(supabase);
  // Retour au lien d'origine (ex. devis reçu par e-mail), réservé aux comptes clients et aux chemins du portail.
  const next = String(formData.get("next") ?? "");
  redirect(home === "/portal" && /^\/portal\/[\w\-/]*$/.test(next) ? next : home);
}

export async function signup(_: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = signupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { organizationName, fullName, email, password } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { organization_name: organizationName, full_name: fullName } },
  });
  if (error) return { error: "Inscription impossible : " + error.message };
  if (!data.session) {
    return { error: "Compte créé. Confirmez votre email puis connectez-vous." };
  }

  const { error: orgError } = await supabase.rpc("create_organization", {
    org_name: organizationName,
    member_name: fullName,
  });
  if (orgError) return { error: "Création de l'entreprise impossible" };
  redirect("/dashboard");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function setPassword(_: AuthState, formData: FormData): Promise<AuthState> {
  const password = String(formData.get("password") ?? "");
  if (password.length < 10) return { error: "10 caractères minimum" };
  if (password !== formData.get("confirm")) return { error: "Les mots de passe ne correspondent pas" };

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "Mise à jour impossible" };
  redirect(await homePath(supabase));
}

export async function requestPasswordReset(_: AuthState & { message?: string }, formData: FormData): Promise<AuthState & { message?: string }> {
  const parsed = z.email("Email invalide").safeParse(String(formData.get("email") ?? "").trim());
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!site) return { error: "NEXT_PUBLIC_SITE_URL n'est pas configurée." };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, { redirectTo: `${site}/auth/callback?next=/set-password` });
  if (error && /rate limit/i.test(error.message)) return { error: "Trop de demandes : patientez quelques minutes avant de réessayer." };
  // Réponse identique que le compte existe ou non.
  return { message: "Si un compte existe pour cette adresse, un lien de réinitialisation vient d'être envoyé." };
}
