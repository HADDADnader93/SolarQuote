import { z } from "zod";
import { COST_CATEGORIES, type CostCategory } from "./engine";
import { CONNECTION_SOURCES } from "./connection";

const categories = Object.keys(COST_CATEGORIES) as [CostCategory, ...CostCategory[]];

export const quoteLineSchema = z.object({
  category: z.enum(categories),
  label: z.string().trim().min(1, "Libellé requis").max(300),
  quantity: z.number().min(0),
  unit: z.string().trim().max(30).default("unité"),
  unit_cost_ht: z.number().min(0),
  margin_rate: z.number().min(0).max(0.9999).nullable().optional(), // fraction
  discount_rate: z.number().min(0).max(1).default(0), // fraction
  vat_rate: z.number().min(0).max(100),
  product_id: z.uuid().optional(),
  connection_key: z.string().max(50).optional(),
  connection_source: z.enum(Object.keys(CONNECTION_SOURCES) as [keyof typeof CONNECTION_SOURCES]).optional(),
  connection_notes: z.string().max(500).optional(),
});

export const saveQuoteSchema = z.object({
  quote_id: z.uuid().optional(),
  project_id: z.uuid(),
  valid_until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date de validité requise"),
  notes: z.string().trim().max(2000).optional(),
  currency: z.enum(["EUR", "TND"]).default("EUR"),
  mode: z.enum(["markup", "margin"]),
  default_margin_rate: z.number().min(0).max(0.9999), // fraction
  category_margin_rates: z.partialRecord(z.enum(categories), z.number().min(0).max(0.9999)).default({}),
  lines: z.array(quoteLineSchema).min(1, "Ajoutez au moins une ligne").max(300),
  form: z.unknown().optional(), // état de l'éditeur, conservé dans le snapshot pour réédition
  new_version: z.boolean().default(false),
});

export type SaveQuoteInput = z.infer<typeof saveQuoteSchema>;
