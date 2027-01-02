import { z } from "zod";
import { CUSTOMER_TYPES, INSTALLATION_TYPES, PRODUCT_CATEGORIES } from "@/lib/constants";

// Les champs de formulaire vides sont traités comme absents.
const blank = (v: unknown) => (v === "" || v === null ? undefined : v);
const text = (max = 500) => z.preprocess(blank, z.string().trim().max(max).optional());

export const customerSchema = z.object({
  type: z.enum(Object.keys(CUSTOMER_TYPES) as [keyof typeof CUSTOMER_TYPES]),
  name: z.string().trim().min(2, "Nom ou raison sociale requis").max(200),
  address: text(),
  postal_code: z.preprocess(blank, z.string().regex(/^\d{5}$/, "Code postal à 5 chiffres").optional()),
  city: text(120),
  email: z.preprocess(blank, z.email("Email invalide").optional()),
  phone: text(30),
  siret: z.preprocess(
    (v) => blank(typeof v === "string" ? v.replace(/\s/g, "") : v),
    z.string().regex(/^\d{14}$/, "SIRET à 14 chiffres").optional(),
  ),
  notes: text(2000),
});

export const supplierSchema = z.object({
  name: z.string().trim().min(2, "Nom requis").max(200),
  email: z.preprocess(blank, z.email("Email invalide").optional()),
  phone: text(30),
  notes: text(2000),
});

const money = (label: string) =>
  z.preprocess(blank, z.coerce.number({ error: `${label} invalide` }).min(0, `${label} doit être positif`));

export const productSchema = z.object({
  category: z.enum(PRODUCT_CATEGORIES, { error: "Catégorie requise" }),
  name: z.string().trim().min(2, "Nom requis").max(200),
  brand: text(120),
  reference: text(120),
  supplier_id: z.preprocess(blank, z.uuid().optional()),
  purchase_price_ht: money("Prix d'achat"),
  sale_price_ht: z.preprocess(blank, z.coerce.number().min(0, "Prix de vente invalide").optional()),
  vat_rate: z.preprocess(blank, z.coerce.number({ error: "TVA requise" }).min(0).max(100)),
  unit: z.string().trim().min(1, "Unité requise").max(30),
  area_m2: z.preprocess(blank, z.coerce.number({ error: "Surface invalide" }).positive("Surface invalide").optional()),
  power_w: z.preprocess(blank, z.coerce.number({ error: "Puissance invalide" }).min(0, "Puissance invalide").optional()),
  description: text(2000),
  track_stock: z.preprocess((v) => v === "on", z.boolean()),
  stock_qty: z.preprocess(blank, z.coerce.number({ error: "Quantité invalide" }).optional()),
  stock_alert_qty: z.preprocess(blank, z.coerce.number({ error: "Seuil invalide" }).min(0, "Seuil invalide").optional()),
});

const optNum = z.number().positive().optional();

export const projectSchema = z.object({
  customer_id: z.uuid({ error: "Client requis" }),
  name: z.string({ error: "Nom du projet requis" }).trim().min(2, "Nom du projet requis").max(200),
  site_address: z.string().trim().max(500).optional(),
  project_date: z.string().optional(),
  owner_profile_id: z.uuid().optional(),
  description: z.string().trim().max(3000).optional(),
  installation_type: z.enum(Object.keys(INSTALLATION_TYPES) as [keyof typeof INSTALLATION_TYPES], {
    error: "Type d'installation requis",
  }),
  connection_type: z.enum(["BT", "MT_HTA"], { error: "Type de raccordement requis" }),
  sizing: z.object({
    total_kwc: optNum,
    panel_count: z.number().int().positive().optional(),
    panel_unit_power_wc: optNum,
    panel_brand: z.string().trim().max(120).optional(),
    panel_reference: z.string().trim().max(120).optional(),
    inverter_type: z.string().trim().max(120).optional(),
    inverter_power_kw: optNum,
    inverter_count: z.number().int().positive().optional(),
    battery_count: z.number().int().positive().optional(),
    battery_unit_power_kw: optNum,
    battery_description: z.string().trim().max(200).optional(),
    storage_power_kw: optNum,
    available_area_m2: optNum,
    roof_type: z.string().trim().max(120).optional(),
    orientation: z.string().trim().max(30).optional(),
    tilt_deg: z.number().min(0).max(90).optional(),
  }),
});

export type ProjectInput = z.infer<typeof projectSchema>;
