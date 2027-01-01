"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { configFromSettings, estimate } from "@/lib/site/estimate";
import { esc, mailConfigured, sendMail } from "@/server/services/mail";
import { audit } from "@/server/queries/settings";
import { type FormState, formValues, zodState } from "./helpers";

const opt = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (v === "" || v == null ? undefined : v), schema.optional());
const text = (max: number) => opt(z.string().trim().max(max));
const num = (max: number, min = 0) => opt(z.coerce.number().min(min).max(max));

const siteSchema = z.object({
  site_enabled: z.preprocess((v) => v === "on", z.boolean()),
  site_slug: opt(z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/, "3 à 40 caractères : lettres minuscules, chiffres et tirets.")),
  site_headline: text(120),
  site_about: text(2000),
  site_services: text(1000),
  site_expert_hours: text(200),
  est_yield_kwh_kwc: num(3000, 0.01),
  est_price_per_kwc: num(100000, 0.01),
  est_elec_price_kwh: num(10, 0.0001),
  est_m2_per_kwc: num(100, 0.01),
});

export async function saveSiteSettings(_: FormState, fd: FormData): Promise<FormState> {
  const s = await requireSession();
  if (s.profile.role !== "admin") return { error: "Réservé aux administrateurs." };
  const p = siteSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return zodState(p.error, fd);
  if (p.data.site_enabled && !p.data.site_slug) return { error: "Choisissez une adresse pour publier le site.", fieldErrors: { site_slug: "Adresse requise." }, values: formValues(fd) };
  const clean = Object.fromEntries(Object.entries(p.data).map(([k, v]) => [k, v ?? null]));
  const { data: rows, error } = await s.supabase.from("organization_settings").update(clean).eq("organization_id", s.profile.organizationId).select("organization_id");
  if (error) {
    if (error.code === "23505") return { error: "Cette adresse est déjà utilisée.", fieldErrors: { site_slug: "Adresse déjà prise." }, values: formValues(fd) };
    const missing = error.code === "42703" || error.code === "PGRST204" || /column|schema cache/i.test(error.message);
    return {
      error: missing ? "La base n'est pas à jour : exécutez la migration 0010_public_site.sql dans Supabase (SQL Editor)." : `Enregistrement impossible : ${error.message}`,
      values: formValues(fd),
    };
  }
  if (!rows?.length) {
    const { error: insErr } = await createAdminClient().from("organization_settings").upsert({ organization_id: s.profile.organizationId, ...clean });
    if (insErr) return { error: `Enregistrement impossible : ${insErr.message}`, values: formValues(fd) };
  }
  await audit(s.supabase, s.profile.organizationId, "update", "site_settings", null);
  revalidatePath("/settings/site");
  return { message: "Site enregistré." };
}

const leadSchema = z.object({
  name: z.string().trim().min(2, "Nom requis.").max(120),
  email: z.email("E-mail invalide."),
  phone: text(30),
  city: text(100),
  postal_code: text(10),
  project_type: opt(z.enum(["residential", "professional"])),
  annual_kwh: num(10_000_000),
  monthly_bill: num(1_000_000),
  area_m2: num(100_000),
  roof_type: text(60),
  orientation: text(30),
  preferred_date: opt(z.iso.date()),
  preferred_slot: opt(z.enum(["morning", "afternoon", "evening"])),
  message: text(1000),
  consent: z.literal("on", "Votre accord est nécessaire pour être recontacté."),
});

const SLOTS = { morning: "Matin", afternoon: "Après-midi", evening: "Fin de journée" } as const;

export async function submitLead(slug: string, _: FormState, fd: FormData): Promise<FormState> {
  // Champ piège invisible : un robot le remplit, un humain non.
  if (String(fd.get("website") ?? "")) return { message: "Merci, votre demande a bien été envoyée." };
  const p = leadSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return zodState(p.error, fd);
  const d = p.data;
  if (!d.annual_kwh && !d.monthly_bill) return { error: "Indiquez votre consommation annuelle ou votre facture mensuelle.", fieldErrors: { monthly_bill: "Requis." }, values: formValues(fd) };

  const admin = createAdminClient();
  const { data: st } = await admin.from("organization_settings").select("*").eq("site_slug", slug).eq("site_enabled", true).maybeSingle();
  if (!st) return { error: "Ce site n'est pas disponible." };
  const cfg = configFromSettings(st);
  const est = cfg ? estimate({ annualKwh: d.annual_kwh, monthlyBill: d.monthly_bill, areaM2: d.area_m2 }, cfg) : null;

  const { data: lead, error } = await admin.from("leads").insert({
    organization_id: st.organization_id, name: d.name, email: d.email, phone: d.phone ?? null, city: d.city ?? null, postal_code: d.postal_code ?? null,
    project_type: d.project_type ?? null, annual_kwh: d.annual_kwh ?? null, monthly_bill: d.monthly_bill ?? null, area_m2: d.area_m2 ?? null,
    roof_type: d.roof_type ?? null, orientation: d.orientation ?? null, estimate: est, preferred_date: d.preferred_date ?? null,
    preferred_slot: d.preferred_slot ?? null, message: d.message ?? null,
  }).select("id").single();
  if (error || !lead) return { error: "Envoi impossible, réessayez dans un instant.", values: formValues(fd) };

  // Les e-mails sont un plus : la demande est déjà enregistrée.
  if (mailConfigured()) {
    try {
      const { data: org } = await admin.from("organizations").select("name, email").eq("id", st.organization_id).maybeSingle();
      const fromName = st.brand_name || org?.name || "Votre installateur";
      const when = [d.preferred_date, d.preferred_slot ? SLOTS[d.preferred_slot] : null].filter(Boolean).join(" · ") || "à convenir";
      if (org?.email) {
        await sendMail({
          to: org.email, fromName, replyTo: d.email, subject: `Nouvelle demande de rendez-vous : ${d.name}`,
          html: `<p>Nouvelle demande via votre site web.</p><p><b>${esc(d.name)}</b><br>${esc(d.email)}${d.phone ? `<br>${esc(d.phone)}` : ""}<br>Créneau souhaité : ${esc(when)}</p>${est ? `<p>Estimation : ${est.kwc} kWc, ${est.annualSavings} ${esc(st.est_currency)}/an d'économies estimées.</p>` : ""}${d.message ? `<p>${esc(d.message)}</p>` : ""}`,
        });
      }
      await sendMail({
        to: d.email, fromName, replyTo: org?.email, subject: "Votre demande de rendez-vous est bien reçue",
        html: `<p>Bonjour ${esc(d.name)},</p><p>Nous avons bien reçu votre demande. Un expert vous recontactera pour en discuter (créneau souhaité : ${esc(when)}).</p><p>${esc(fromName)}</p>`,
      });
    } catch {
      // ignoré
    }
  }
  return { message: "Merci, votre demande a bien été envoyée." };
}

const STATUSES = ["new", "contacted", "scheduled", "closed"] as const;

export async function setLeadStatus(id: string, status: string): Promise<{ error?: string }> {
  const s = await requireSession();
  if (!["admin", "commercial"].includes(s.profile.role)) return { error: "Droits insuffisants." };
  if (!(STATUSES as readonly string[]).includes(status)) return { error: "Statut inconnu." };
  const { error } = await s.supabase.from("leads").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: "Mise à jour impossible." };
  revalidatePath("/leads");
  return {};
}
