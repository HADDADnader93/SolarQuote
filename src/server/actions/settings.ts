"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession, type Role } from "@/lib/auth/session";
import { hasFeature } from "@/lib/billing/plans";
import { brandIssues, FONTS, HEX, RADII, type BrandFont, type BrandRadius } from "@/lib/brand/theme";
import { audit } from "@/server/queries/settings";
import { getSubscription } from "@/server/services/org-context";
import { type FormState, zodState } from "./helpers";

async function adminSession() {
  const s = await requireSession();
  return s.profile.role === ("admin" as Role) ? s : null;
}
const NO: FormState = { error: "Réservé aux administrateurs." };
const ok = (message = "Enregistré."): FormState => ({ message });

const opt = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (v === "" || v == null ? undefined : v), schema.optional());
const text = (max: number) => opt(z.string().trim().max(max));
const money = opt(z.coerce.number().min(0).max(10_000_000));

const companySchema = z.object({
  name: z.string().trim().min(2, "Nom requis.").max(200),
  siret: opt(z.string().trim().regex(/^\d{14}$/, "SIRET : 14 chiffres.")),
  vat_number: text(30),
  email: opt(z.email("E-mail invalide.")),
  phone: text(30),
  address: text(300),
  postal_code: text(10),
  city: text(100),
});

export async function saveCompany(_: FormState, fd: FormData): Promise<FormState> {
  const s = await adminSession();
  if (!s) return NO;
  const p = companySchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return zodState(p.error);
  const clean = Object.fromEntries(Object.entries(p.data).map(([k, v]) => [k, v ?? null]));
  const { error } = await s.supabase.from("organizations").update(clean).eq("id", s.profile.organizationId);
  if (error) return { error: "Enregistrement impossible." };
  await audit(s.supabase, s.profile.organizationId, "settings.company_updated", "organization", s.profile.organizationId);
  revalidatePath("/settings", "layout");
  return ok();
}

export async function uploadLogo(_: FormState, fd: FormData): Promise<FormState> {
  const s = await adminSession();
  if (!s) return NO;
  const file = fd.get("logo");
  if (!(file instanceof File) || file.size === 0) return { error: "Choisissez un fichier." };
  if (!["image/png", "image/jpeg"].includes(file.type)) return { error: "Formats acceptés : PNG ou JPEG." };
  if (file.size > 2 * 1024 * 1024) return { error: "Taille maximale : 2 Mo." };

  const buf = Buffer.from(await file.arrayBuffer());
  const png = buf.subarray(0, 4).toString("hex") === "89504e47";
  const jpg = buf.subarray(0, 2).toString("hex") === "ffd8";
  if ((file.type === "image/png" && !png) || (file.type === "image/jpeg" && !jpg)) return { error: "Le fichier n'est pas une image valide." };

  const orgId = s.profile.organizationId;
  const path = `${orgId}/logo-${Date.now()}.${png ? "png" : "jpg"}`;
  const { error } = await s.supabase.storage.from("logos").upload(path, buf, { contentType: file.type });
  if (error) return { error: "Téléversement impossible." };

  const { data: prev } = await s.supabase.from("organization_settings").select("logo_path").eq("organization_id", orgId).maybeSingle();
  const { error: upd } = await s.supabase.from("organization_settings").update({ logo_path: path, updated_at: new Date().toISOString() }).eq("organization_id", orgId);
  if (upd) return { error: "Enregistrement impossible." };
  if (prev?.logo_path) await s.supabase.storage.from("logos").remove([prev.logo_path]);
  revalidatePath("/settings", "layout");
  return ok("Logo enregistré.");
}

export async function removeLogo(): Promise<{ error?: string }> {
  const s = await adminSession();
  if (!s) return NO;
  const orgId = s.profile.organizationId;
  const { data: prev } = await s.supabase.from("organization_settings").select("logo_path").eq("organization_id", orgId).maybeSingle();
  await s.supabase.from("organization_settings").update({ logo_path: null }).eq("organization_id", orgId);
  if (prev?.logo_path) await s.supabase.storage.from("logos").remove([prev.logo_path]);
  revalidatePath("/settings", "layout");
  return {};
}

const quoteSettingsSchema = z.object({
  quote_prefix: z.string().trim().min(1, "Préfixe requis.").max(10).regex(/^[A-Za-z0-9-]+$/, "Lettres, chiffres et tirets uniquement."),
  next_quote_number: z.coerce.number().int().min(1),
  default_margin_mode: z.enum(["markup", "margin"]),
  default_margin_pct: opt(z.coerce.number().min(0).max(99.99)),
  labor_hourly_rate: money,
  travel_cost: money,
  rental_rate_daily: money,
  quote_validity_days: z.coerce.number().int().min(1).max(730),
  payment_terms: text(2000),
  delay_text: text(1000),
  bank_details: text(1000),
  terms_and_conditions: text(20000),
});

export async function saveQuoteSettings(_: FormState, fd: FormData): Promise<FormState> {
  const s = await adminSession();
  if (!s) return NO;
  const p = quoteSettingsSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return zodState(p.error);
  const { default_margin_pct, next_quote_number, ...rest } = p.data;
  const orgId = s.profile.organizationId;

  const { data: cur } = await s.supabase.from("organization_settings").select("next_quote_number").eq("organization_id", orgId).single();
  if (cur && next_quote_number < cur.next_quote_number) {
    return { error: "Certains champs sont invalides.", fieldErrors: { next_quote_number: `Le prochain numéro ne peut pas être inférieur à ${cur.next_quote_number} (numéros déjà attribués).` } };
  }
  const clean = Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, v ?? null]));
  const { error } = await s.supabase
    .from("organization_settings")
    .update({
      ...clean,
      next_quote_number,
      default_margin_rate: default_margin_pct == null ? null : Math.round(default_margin_pct * 100) / 10000,
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", orgId)
    .lte("next_quote_number", next_quote_number);
  if (error) return { error: "Enregistrement impossible." };
  await audit(s.supabase, orgId, "settings.quotes_updated", "organization", orgId);
  revalidatePath("/settings", "layout");
  return ok();
}

const pdfSchema = z.object({
  pdf_template: z.enum(["classic", "modern", "minimal"]),
  pdf_accent_color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Couleur invalide."),
  pdf_intro_text: text(2000),
  pdf_footer_text: text(500),
});

export async function savePdfSettings(_: FormState, fd: FormData): Promise<FormState> {
  const s = await adminSession();
  if (!s) return NO;
  const p = pdfSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return zodState(p.error);
  const sub = await getSubscription(s.profile.organizationId);
  if (!hasFeature(sub.plan, "custom_pdf_templates")) return { error: "La personnalisation du PDF nécessite la formule Pro ou supérieure." };
  const { error } = await s.supabase
    .from("organization_settings")
    .update({ ...p.data, pdf_intro_text: p.data.pdf_intro_text ?? null, pdf_footer_text: p.data.pdf_footer_text ?? null, updated_at: new Date().toISOString() })
    .eq("organization_id", s.profile.organizationId);
  if (error) return { error: "Enregistrement impossible." };
  revalidatePath("/settings", "layout");
  return ok();
}

const templateSchema = z.object({
  name: z.string().trim().min(2, "Nom requis.").max(120),
  connection_type: z.enum(["BT", "MT_HTA"]),
  lines: z
    .array(
      z.object({
        key: z.string().min(1).max(60),
        label: z.string().trim().min(1, "Libellé requis.").max(200),
        amount: z.number().min(0).max(100_000_000).optional(),
        vat_rate: z.number().min(0).max(100).optional(),
        source: z.enum(["manual", "study", "supplier", "grid_operator"]).optional(),
      }),
    )
    .min(1, "Ajoutez au moins une ligne.")
    .max(50),
});

export async function saveCostTemplate(id: string | null, input: unknown): Promise<{ error?: string }> {
  const s = await adminSession();
  if (!s) return NO;
  const sub = await getSubscription(s.profile.organizationId);
  if (!hasFeature(sub.plan, "advanced_connection_costs")) return { error: "Les modèles de coûts de raccordement nécessitent la formule Business." };
  const p = templateSchema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Données invalides." };
  const { error } = id
    ? await s.supabase.from("cost_templates").update(p.data).eq("id", id)
    : await s.supabase.from("cost_templates").insert({ ...p.data, organization_id: s.profile.organizationId });
  if (error) return { error: "Enregistrement impossible." };
  revalidatePath("/settings/templates");
  return {};
}

export async function deleteCostTemplate(id: string): Promise<{ error?: string }> {
  const s = await adminSession();
  if (!s) return NO;
  const { error } = await s.supabase.from("cost_templates").delete().eq("id", id);
  if (error) return { error: "Suppression impossible." };
  revalidatePath("/settings/templates");
  return {};
}

const brandSchema = z.object({
  brand_name: text(60),
  brand_primary: z.string().regex(HEX, "Couleur invalide."),
  brand_dark: z.string().regex(HEX, "Couleur invalide."),
  brand_font: z.enum(Object.keys(FONTS) as [BrandFont, ...BrandFont[]]),
  brand_radius: z.enum(Object.keys(RADII) as [BrandRadius, ...BrandRadius[]]),
  brand_tagline: text(120),
});

export async function saveBrand(_: FormState, fd: FormData): Promise<FormState> {
  const s = await adminSession();
  if (!s) return NO;
  const p = brandSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return zodState(p.error);
  const issues = brandIssues({ primary: p.data.brand_primary, dark: p.data.brand_dark });
  if (issues.length) return { error: issues.join(" ") };
  const { error } = await s.supabase
    .from("organization_settings")
    .update({ ...p.data, brand_name: p.data.brand_name ?? null, brand_tagline: p.data.brand_tagline ?? null, updated_at: new Date().toISOString() })
    .eq("organization_id", s.profile.organizationId);
  if (error) return { error: "Enregistrement impossible." };
  await audit(s.supabase, s.profile.organizationId, "brand.update", "organization_settings", s.profile.organizationId, {});
  revalidatePath("/", "layout");
  return ok("Apparence mise à jour.");
}

export async function resetBrand(): Promise<{ error?: string }> {
  const s = await adminSession();
  if (!s) return { error: NO.error };
  const { error } = await s.supabase
    .from("organization_settings")
    .update({ brand_name: null, brand_primary: null, brand_dark: null, brand_font: null, brand_radius: null, brand_tagline: null, updated_at: new Date().toISOString() })
    .eq("organization_id", s.profile.organizationId);
  if (error) return { error: "Réinitialisation impossible." };
  revalidatePath("/", "layout");
  return {};
}
