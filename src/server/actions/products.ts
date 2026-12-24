"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { productSchema } from "@/lib/validation/schemas";
import { FORBIDDEN, type FormState, writerSession, zodState } from "./helpers";

const MAX_DATASHEET = 10 * 1024 * 1024;

export async function saveProduct(id: string | null, _: FormState, fd: FormData): Promise<FormState> {
  const session = await writerSession();
  if (!session) return FORBIDDEN;

  const file = fd.get("datasheet");
  fd.delete("datasheet");
  const parsed = productSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodState(parsed.error, fd);

  const hasFile = file instanceof File && file.size > 0;
  if (hasFile) {
    if (file.type !== "application/pdf") return { fieldErrors: { datasheet: "Fichier PDF uniquement" }, error: "Fiche technique invalide." };
    if (file.size > MAX_DATASHEET) return { fieldErrors: { datasheet: "10 Mo maximum" }, error: "Fiche technique trop volumineuse." };
  }

  const { supabase, profile } = session;
  if (parsed.data.supplier_id) {
    // RLS ne renvoie que les fournisseurs de l'entreprise : évite les références inter-entreprises.
    const { data } = await supabase.from("suppliers").select("id").eq("id", parsed.data.supplier_id).maybeSingle();
    if (!data) return { error: "Fournisseur introuvable." };
  }
  const values = { ...parsed.data, supplier_id: parsed.data.supplier_id ?? null, sale_price_ht: parsed.data.sale_price_ht ?? null };

  let productId = id;
  if (id) {
    const { error } = await supabase.from("products").update({ ...values, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) return { error: "Enregistrement impossible." };
  } else {
    const { data, error } = await supabase
      .from("products")
      .insert({ ...values, organization_id: profile.organizationId })
      .select("id")
      .single();
    if (error) return { error: "Enregistrement impossible." };
    productId = data.id;
  }

  if (hasFile) {
    const path = `${profile.organizationId}/${productId}.pdf`;
    const { error } = await supabase.storage.from("datasheets").upload(path, file, { upsert: true, contentType: "application/pdf" });
    if (error) return { error: "Produit enregistré, mais l'envoi de la fiche technique a échoué." };
    await supabase.from("products").update({ datasheet_path: path }).eq("id", productId!);
  }

  revalidatePath("/catalog");
  redirect("/catalog");
}

export async function deleteProduct(id: string): Promise<{ error?: string }> {
  const session = await writerSession();
  if (!session) return FORBIDDEN;
  const { supabase, profile } = session;
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) return { error: "Suppression impossible." };
  await supabase.storage.from("datasheets").remove([`${profile.organizationId}/${id}.pdf`]);
  revalidatePath("/catalog");
  redirect("/catalog");
}
