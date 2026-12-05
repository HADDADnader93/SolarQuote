"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { inviteCustomer } from "./portal";
import { customerSchema } from "@/lib/validation/schemas";
import { dbError, FORBIDDEN, type FormState, writerSession, zodState } from "./helpers";

export async function saveCustomer(id: string | null, _: FormState, fd: FormData): Promise<FormState> {
  const session = await writerSession();
  if (!session) return FORBIDDEN;
  const parsed = customerSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodState(parsed.error);

  const { supabase, profile } = session;
  let customerId = id;
  if (id) {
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
