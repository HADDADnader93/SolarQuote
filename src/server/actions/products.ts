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
  // Le stock en cours ne se modifie que par mouvements (ajustement ou devis accepté) pour garder l'historique.
  const { stock_qty: initialStock, stock_alert_qty, ...rest } = parsed.data;
  const values = { ...rest, stock_alert_qty: stock_alert_qty ?? 0, supplier_id: parsed.data.supplier_id ?? null, power_w: parsed.data.power_w ?? null, area_m2: parsed.data.area_m2 ?? null, sale_price_ht: parsed.data.sale_price_ht ?? null };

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
    if (values.track_stock && initialStock) await supabase.rpc("adjust_stock", { p_product: data.id, p_delta: initialStock, p_note: "Stock initial", p_reason: "initial" });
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

export async function adjustStock(productId: string, _: FormState, fd: FormData): Promise<FormState> {
  const session = await writerSession();
  if (!session) return FORBIDDEN;
  const delta = Number(String(fd.get("delta") ?? "").replace(",", "."));
  if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 10_000_000) return { error: "Indiquez une quantité non nulle (positive pour une entrée, négative pour une sortie).", values: { delta: String(fd.get("delta") ?? ""), note: String(fd.get("note") ?? "") } };
  const note = String(fd.get("note") ?? "").slice(0, 200);
  const { error } = await session.supabase.rpc("adjust_stock", { p_product: productId, p_delta: delta, p_note: note, p_reason: "manual" });
  if (error) return { error: error.message.includes("column") || error.message.includes("function") ? "Base non à jour : exécutez la migration 0011_stock.sql dans Supabase." : "Ajustement impossible." };
  revalidatePath("/catalog");
  revalidatePath(`/catalog/${productId}`);
  return { message: "Stock mis à jour." };
}
