"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { inviteCustomer } from "./portal";
import { customerSchema } from "@/lib/validation/schemas";
import { dbError, FORBIDDEN, type FormState, writerSession, zodState } from "./helpers";

// Garde le compte de connexion du client synchronisé avec sa fiche (e-mail, nom).
async function syncPortalAccount(supabase: SupabaseClient, customerId: string, name: string, email: string | undefined): Promise<FormState | null> {
  const { data: acc } = await supabase.from("customer_accounts").select("auth_user_id, email").eq("customer_id", customerId).maybeSingle();
  if (!acc) return null;
  if (!email) return { error: "Ce client a un accès au portail : supprimez l'accès avant de retirer son e-mail." };
  const admin = createAdminClient();
  const emailChanged = email.toLowerCase() !== acc.email.toLowerCase();
  const { error } = await admin.auth.admin.updateUserById(acc.auth_user_id, {
    ...(emailChanged ? { email, email_confirm: true } : {}),
    user_metadata: { full_name: name },
  });
  if (error) {
    return { error: /already|registered/i.test(error.message) ? "Cette adresse e-mail est déjà utilisée par un autre compte." : `Mise à jour du compte client impossible : ${error.message}` };
  }
  if (emailChanged) {
    const { error: e2 } = await admin.from("customer_accounts").update({ email }).eq("customer_id", customerId);
    if (e2) return { error: "Mise à jour du compte client impossible." };
  }
  return null;
}

export async function saveCustomer(id: string | null, _: FormState, fd: FormData): Promise<FormState> {
  const session = await writerSession();
  if (!session) return FORBIDDEN;
  const parsed = customerSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodState(parsed.error, fd);

  const { supabase, profile } = session;
  let customerId = id;
  if (id) {
    const sync = await syncPortalAccount(supabase, id, parsed.data.name, parsed.data.email);
    if (sync) return sync;
    const { error } = await supabase.from("customers").update({ ...parsed.data, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) return { error: "Enregistrement impossible." };
  } else {
    const { data, error } = await supabase
      .from("customers")
      .insert({ ...parsed.data, organization_id: profile.organizationId })
      .select("id")
      .single();
    if (error) return { error: "Enregistrement impossible." };
    customerId = data.id;
    if (fd.get("invite_portal") === "on" && parsed.data.email) await inviteCustomer(data.id);
  }
  revalidatePath("/customers");
  redirect(`/customers/${customerId}`);
}

export async function deleteCustomer(id: string): Promise<{ error?: string }> {
  const session = await writerSession();
  if (!session) return FORBIDDEN;
  const { error } = await session.supabase.from("customers").delete().eq("id", id);
  if (error) return { error: dbError(error.code, "Ce client a des projets ou des devis : supprimez-les d'abord.") };
  revalidatePath("/customers");
  redirect("/customers");
}
