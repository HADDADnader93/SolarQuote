"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supplierSchema } from "@/lib/validation/schemas";
import { FORBIDDEN, type FormState, writerSession, zodState } from "./helpers";

export async function saveSupplier(id: string | null, _: FormState, fd: FormData): Promise<FormState> {
  const session = await writerSession();
  if (!session) return FORBIDDEN;
  const parsed = supplierSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodState(parsed.error);

  const { supabase, profile } = session;
  const { error } = id
    ? await supabase.from("suppliers").update(parsed.data).eq("id", id)
    : await supabase.from("suppliers").insert({ ...parsed.data, organization_id: profile.organizationId });
  if (error) return { error: "Enregistrement impossible." };
  revalidatePath("/catalog/suppliers");
  redirect("/catalog/suppliers");
}

export async function deleteSupplier(id: string): Promise<{ error?: string }> {
  const session = await writerSession();
  if (!session) return FORBIDDEN;
  const { error } = await session.supabase.from("suppliers").delete().eq("id", id);
  if (error) return { error: "Suppression impossible." };
  revalidatePath("/catalog/suppliers");
  redirect("/catalog/suppliers");
}
