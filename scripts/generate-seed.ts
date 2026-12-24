// Génère supabase/seed.sql : entreprise de démonstration 100 % fictive.
// Usage : npm run seed:generate
// Les montants ci-dessous sont des valeurs de démonstration, pas des tarifs de référence.
import { writeFileSync } from "node:fs";
import { computeQuote, type CostCategory } from "../src/lib/quote/engine";

const DEMO_EMAIL = "demo@solarquote.example";
const PORTAL_EMAIL = "client1@exemple-demo.example";
const DEMO_PASSWORD = "Demo-SolarQuote-2025";
const VAT = 20;
const MARKUP = 0.25;
const LABOR = 55;
const TRAVEL = 80;

// PRNG déterministe : la sortie est identique à chaque exécution.
let seed = 20250101;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T>(a: readonly T[]) => a[Math.floor(rand() * a.length)];

const uid = (kind: string, n: number) => `${kind}-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;
const ORG = uid("a0000001", 1);
const USER = uid("a0000002", 1);
const PROFILE = uid("a0000003", 1);
const PORTAL_USER = uid("a0000002", 2);

// Expression SQL brute (dates relatives, références) insérée telle quelle.
type Raw = { sql: string };
const sql = (s: string): Raw => ({ sql: s });
const isRaw = (v: unknown): v is Raw => typeof v === "object" && v !== null && "sql" in v;

const q = (v: unknown): string => {
  if (v === null || v === undefined) return "null";
  if (isRaw(v)) return v.sql;
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "object") return `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
  return `'${String(v).replace(/'/g, "''")}'`;
};

const out: string[] = [];
const insert = (table: string, rows: Record<string, unknown>[]) => {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  out.push(`insert into ${table} (${cols.join(", ")}) values\n${rows.map((r) => `  (${cols.map((c) => q(r[c])).join(", ")})`).join(",\n")};`);
};

// Fournisseurs ---------------------------------------------------------------
const suppliers = ["Solaris Distribution (démo)", "Électro Pro Négoce (démo)", "Énergie Matériel Sud (démo)", "HTA Équipements (démo)"].map((name, i) => ({
  id: uid("b0000001", i + 1), organization_id: ORG, name, email: `contact${i + 1}@fournisseur-demo.example`, phone: `01 00 00 00 0${i + 1}`, notes: "Fournisseur fictif de démonstration.",
}));

// Produits (30) --------------------------------------------------------------
const productDefs: [string, string, string, string, number, string][] = [
  ["Panneaux photovoltaïques", "Panneau monocristallin 450 Wc", "DemoSun", "DS-450M", 118, "unité"],
  ["Panneaux photovoltaïques", "Panneau monocristallin 500 Wc", "DemoSun", "DS-500M", 132, "unité"],
  ["Panneaux photovoltaïques", "Panneau bifacial 550 Wc", "DemoSun", "DS-550B", 149, "unité"],
  ["Onduleurs", "Onduleur string 5 kW monophasé", "VoltDemo", "VD-5K", 780, "unité"],
  ["Onduleurs", "Onduleur string 10 kW triphasé", "VoltDemo", "VD-10K", 1290, "unité"],
  ["Onduleurs", "Onduleur string 50 kW triphasé", "VoltDemo", "VD-50K", 4950, "unité"],
  ["Onduleurs", "Onduleur central 250 kW", "VoltDemo", "VD-250C", 21500, "unité"],
  ["Micro-onduleurs", "Micro-onduleur 400 VA", "VoltDemo", "VD-M400", 96, "unité"],
  ["Batteries", "Batterie lithium 5 kWh", "StockDemo", "SD-5", 1850, "unité"],
  ["Batteries", "Batterie lithium 10 kWh", "StockDemo", "SD-10", 3300, "unité"],
  ["Structures de fixation", "Kit fixation toiture tuiles (par panneau)", "FixDemo", "FX-T", 28, "unité"],
  ["Structures de fixation", "Kit fixation bac acier (par panneau)", "FixDemo", "FX-B", 24, "unité"],
  ["Structures de fixation", "Structure au sol (par panneau)", "FixDemo", "FX-S", 46, "unité"],
  ["Rails", "Rail aluminium 4,2 m", "FixDemo", "RL-42", 21, "unité"],
  ["Câbles", "Câble solaire 6 mm² (mètre)", "CâbleDemo", "CB-6", 1.1, "m"],
  ["Câbles", "Câble AC 5G10 (mètre)", "CâbleDemo", "CB-AC10", 6.4, "m"],
  ["Câbles", "Câble HTA 20 kV (mètre)", "CâbleDemo", "CB-HTA", 38, "m"],
  ["Connecteurs", "Paire de connecteurs MC4", "CâbleDemo", "CN-MC4", 3.2, "unité"],
  ["Coffrets électriques", "Coffret DC 2 strings", "ElecDemo", "CF-DC2", 210, "unité"],
  ["Coffrets électriques", "Coffret AC monophasé", "ElecDemo", "CF-AC1", 185, "unité"],
  ["Coffrets électriques", "Coffret AC triphasé", "ElecDemo", "CF-AC3", 340, "unité"],
  ["Protections", "Parafoudre DC", "ElecDemo", "PR-PDC", 78, "unité"],
  ["Protections", "Disjoncteur différentiel", "ElecDemo", "PR-DD", 64, "unité"],
  ["Transformateurs", "Transformateur 630 kVA HTA/BT", "HTADemo", "TR-630", 14800, "unité"],
  ["Transformateurs", "Transformateur 1000 kVA HTA/BT", "HTADemo", "TR-1000", 19800, "unité"],
  ["Cellules HTA", "Cellule HTA arrivée/départ", "HTADemo", "CH-AD", 6200, "unité"],
  ["Cellules HTA", "Cellule HTA protection transformateur", "HTADemo", "CH-PT", 7400, "unité"],
  ["Matériel de sécurité", "Kit signalétique et sécurité", "SafeDemo", "SF-K1", 95, "unité"],
  ["Accessoires", "Compteur de production", "ElecDemo", "AC-CP", 120, "unité"],
  ["Accessoires", "Passerelle de supervision", "VoltDemo", "AC-SUP", 175, "unité"],
];
const products = productDefs.map(([category, name, brand, reference, price, unit], i) => ({
  id: uid("b0000003", i + 1), organization_id: ORG, supplier_id: suppliers[i % suppliers.length].id, category, name, brand, reference,
  purchase_price_ht: price, sale_price_ht: null, vat_rate: VAT, unit, description: "Produit fictif de démonstration.",
}));
type Product = (typeof products)[number];
const prod = (ref: string) => products.find((p) => p.reference === ref)!;

// Clients (10) ---------------------------------------------------------------
const customerDefs: [string, string, string, string][] = [
  ["individual", "Camille Durand", "12 rue des Lilas", "Lyon"],
  ["individual", "Julien Moreau", "4 impasse du Verger", "Toulouse"],
  ["individual", "Sophie Lambert", "27 avenue des Pins", "Bordeaux"],
  ["individual", "Nicolas Petit", "8 chemin du Moulin", "Nantes"],
  ["company", "Boulangerie Soleil SARL", "15 zone artisanale Les Prés", "Montpellier"],
  ["company", "Ferme du Haut-Plateau", "Lieu-dit Haut-Plateau", "Clermont-Ferrand"],
  ["company", "Logistique Horizon SAS", "3 parc d'activités Nord", "Lille"],
  ["company", "Industries Mécaniques Rhône", "90 boulevard de l'Industrie", "Valence"],
  ["public_body", "Commune de Val-Clair", "1 place de la Mairie", "Val-Clair"],
  ["public_body", "Communauté de communes des Collines", "2 rue du Conseil", "Saint-Aubin"],
];
const customers = customerDefs.map(([type, name, address, city], i) => ({
  id: uid("b0000002", i + 1), organization_id: ORG, type, name, address, postal_code: String(10000 + i * 7311).slice(0, 5), city,
  email: `client${i + 1}@exemple-demo.example`, phone: `01 00 00 01 ${i + 10}`,
  siret: type === "individual" ? null : String(10000000000000 + i * 1234567), notes: "Client fictif de démonstration.",
}));

// Projets (15) ---------------------------------------------------------------
type ProjectDef = { name: string; customer: number; type: string; connection: "BT" | "MT_HTA"; panels: number; panelRef: string; inv: string; invCount: number; battery?: string };
const projectDefs: ProjectDef[] = [
  { name: "Toiture villa Durand", customer: 0, type: "residential", connection: "BT", panels: 12, panelRef: "DS-450M", inv: "VD-5K", invCount: 1 },
  { name: "Autoconsommation Moreau", customer: 1, type: "self_consumption_surplus", connection: "BT", panels: 14, panelRef: "DS-450M", inv: "VD-5K", invCount: 1 },
  { name: "Maison Lambert avec stockage", customer: 2, type: "battery", connection: "BT", panels: 16, panelRef: "DS-500M", inv: "VD-10K", invCount: 1, battery: "SD-10" },
  { name: "Résidence Petit", customer: 3, type: "self_consumption_total", connection: "BT", panels: 10, panelRef: "DS-450M", inv: "VD-5K", invCount: 1 },
  { name: "Toiture boulangerie", customer: 4, type: "commercial", connection: "BT", panels: 40, panelRef: "DS-500M", inv: "VD-10K", invCount: 2 },
  { name: "Hangar agricole Haut-Plateau", customer: 5, type: "commercial", connection: "BT", panels: 90, panelRef: "DS-500M", inv: "VD-50K", invCount: 1 },
  { name: "Entrepôt Horizon", customer: 6, type: "industrial", connection: "MT_HTA", panels: 1200, panelRef: "DS-550B", inv: "VD-250C", invCount: 2 },
  { name: "Ombrière parking Horizon", customer: 6, type: "carport", connection: "BT", panels: 180, panelRef: "DS-500M", inv: "VD-50K", invCount: 2 },
  { name: "Usine Rhône — toiture", customer: 7, type: "industrial", connection: "MT_HTA", panels: 2400, panelRef: "DS-550B", inv: "VD-250C", invCount: 4 },
  { name: "Centrale au sol Val-Clair", customer: 8, type: "ground", connection: "MT_HTA", panels: 3000, panelRef: "DS-550B", inv: "VD-250C", invCount: 5 },
  { name: "Gymnase communal", customer: 8, type: "commercial", connection: "BT", panels: 60, panelRef: "DS-500M", inv: "VD-10K", invCount: 3 },
  { name: "École des Collines", customer: 9, type: "self_consumption_surplus", connection: "BT", panels: 48, panelRef: "DS-450M", inv: "VD-10K", invCount: 2 },
  { name: "Vente totale ferme", customer: 5, type: "total_sale", connection: "BT", panels: 120, panelRef: "DS-500M", inv: "VD-50K", invCount: 2 },
  { name: "Villa Durand — extension", customer: 0, type: "residential", connection: "BT", panels: 8, panelRef: "DS-450M", inv: "VD-5K", invCount: 1 },
  { name: "Atelier Rhône — stockage", customer: 7, type: "battery", connection: "BT", panels: 80, panelRef: "DS-500M", inv: "VD-50K", invCount: 1, battery: "SD-10" },
];
const projects = projectDefs.map((d, i) => {
  const p = prod(d.panelRef);
  const wc = Number(/(\d+) Wc/.exec(p.name)![1]);
  const inv = prod(d.inv);
  const invKw = Number(/(\d+) kW/.exec(inv.name)?.[1] ?? 250);
  return {
    def: d,
    row: {
      id: uid("b0000004", i + 1), organization_id: ORG, customer_id: customers[d.customer].id, owner_profile_id: PROFILE, name: d.name,
      site_address: `${customers[d.customer].address}, ${customers[d.customer].city}`, project_date: `2025-0${(i % 9) + 1}-${10 + (i % 15)}`,
      installation_type: d.type, connection_type: d.connection, description: "Projet fictif de démonstration.", status: i < 4 ? "in_progress" : "study",
      sizing: {
        total_kwc: Math.round(d.panels * wc) / 1000, panel_count: d.panels, panel_unit_power_wc: wc, panel_brand: p.brand, panel_reference: p.reference,
        inverter_type: inv.name, inverter_power_kw: invKw, inverter_count: d.invCount, roof_type: d.type === "ground" ? "Terrain" : "Toiture",
        orientation: pick(["Sud", "Sud-Est", "Sud-Ouest"]), tilt_deg: pick([15, 20, 30, 35]), ...(d.battery ? { battery_description: prod(d.battery).name } : {}),
      },
    },
  };
});

// Modèles de coûts de raccordement (montants fictifs) ------------------------
const tplLines = (rows: [string, string, number][]) => rows.map(([key, label, amount]) => ({ key, label, amount, vat_rate: VAT, source: "manual" }));
const costTemplates = [
  { id: uid("b0000009", 1), organization_id: ORG, connection_type: "BT", name: "Raccordement BT standard (démo)",
    lines: tplLines([["study", "Étude de raccordement", 450], ["protections", "Coffret et protections", 620], ["cabling", "Câblage", 380], ["works", "Travaux de raccordement", 900]]) },
  { id: uid("b0000009", 2), organization_id: ORG, connection_type: "MT_HTA", name: "Raccordement HTA standard (démo)",
    lines: tplLines([["studies", "Études techniques", 9500], ["substation", "Poste de transformation", 38000], ["hta_cells", "Cellules HTA", 14000], ["civil_works", "Génie civil", 22000],
      ["commissioning", "Essais et mise en service", 6500], ["grid_operator", "Prestations du gestionnaire de réseau", 12000]]) },
];

// Devis (20) -----------------------------------------------------------------
type Status = "draft" | "pending" | "sent" | "viewed" | "accepted" | "rejected" | "expired";
const statuses: Status[] = ["draft", "draft", "draft", "draft", "draft", "pending", "pending", "sent", "sent", "sent", "sent", "viewed", "viewed", "accepted", "accepted", "accepted", "accepted", "rejected", "rejected", "expired"];

type Line = { category: CostCategory; label: string; quantity: number; unit: string; unitCost: number; product?: Product; connKey?: string };
const matLine = (p: Product, quantity: number): Line => ({ category: "material", label: p.name, quantity, unit: p.unit, unitCost: p.purchase_price_ht, product: p });

function buildLines(def: ProjectDef): Line[] {
  const mount = def.type === "ground" ? prod("FX-S") : def.type === "industrial" || def.type === "commercial" ? prod("FX-B") : prod("FX-T");
  const lines: Line[] = [
    matLine(prod(def.panelRef), def.panels), matLine(prod(def.inv), def.invCount), matLine(mount, def.panels), matLine(prod("CB-6"), def.panels * 6),
    matLine(prod("CN-MC4"), Math.ceil(def.panels / 2)), matLine(prod("CF-AC3"), 1), matLine(prod("PR-PDC"), def.invCount),
  ];
  if (def.battery) lines.push(matLine(prod(def.battery), 1));
  const hours = Math.max(8, Math.round(def.panels * 0.9));
  lines.push(
    { category: "labor", label: "Main-d'œuvre — pose et câblage", quantity: hours, unit: "h", unitCost: LABOR },
    { category: "studies", label: "Étude technique", quantity: 1, unit: "forfait", unitCost: def.connection === "BT" ? 350 : 6000 },
    { category: "transport", label: "Frais de déplacement", quantity: Math.max(1, Math.round(hours / 8)), unit: "jour", unitCost: TRAVEL },
  );
  if (def.connection === "MT_HTA") lines.push(matLine(prod("TR-630"), 1), matLine(prod("CH-AD"), 2));
  const tpl = costTemplates[def.connection === "BT" ? 0 : 1];
  for (const l of tpl.lines) lines.push({ category: "connection", label: l.label, quantity: 1, unit: "forfait", unitCost: l.amount, connKey: l.key });
  return lines;
}

const quotes: Record<string, unknown>[] = [];
const versions: Record<string, unknown>[] = [];
const items: Record<string, unknown>[] = [];
const conns: Record<string, unknown>[] = [];
const audits: Record<string, unknown>[] = [];
const lockSql: string[] = [];
const statusSql: string[] = [];
let vN = 0, iN = 0, cN = 0, aN = 0;

const orgSnapshot = {
  name: "SolarDémo Énergies (données fictives)", siret: "00000000000000", vat_number: null, email: DEMO_EMAIL, phone: "01 00 00 00 00",
  address: "1 rue de la Démo", postal_code: "69000", city: "Lyon", logo_path: null,
};
const documentSnapshot = {
  payment_terms: "30 % à la commande, 60 % à la livraison du matériel, 10 % à la réception.", delay_text: "Délai indicatif : 6 à 10 semaines après acceptation.",
  terms_and_conditions: "Conditions générales de démonstration — document fictif, sans valeur contractuelle.", bank_details: "IBAN de démonstration : FR76 0000 0000 0000 0000 0000 000",
  pdf_template: "classic", pdf_accent_color: "#16a34a", pdf_intro_text: null, pdf_footer_text: null,
};
const ago = (days: number) => sql(`now() - interval '${days} days'`);

function addVersion(quoteId: string, version: number, proj: (typeof projects)[number], lines: Line[], createdDaysAgo: number) {
  const result = computeQuote({
    mode: "markup", defaultMarginRate: MARKUP,
    lines: lines.map((l) => ({ category: l.category, label: l.label, quantity: l.quantity, unitCost: l.unitCost, vatRate: VAT, discountRate: 0 })),
  });
  const vid = uid("b0000006", ++vN);
  const c = customers[proj.def.customer];
  versions.push({
    id: vid, organization_id: ORG, quote_id: quoteId, version, created_by: PROFILE, notes: null, created_at: ago(createdDaysAgo),
    snapshot: {
      organization: orgSnapshot,
      customer: { name: c.name, type: c.type, address: c.address, postal_code: c.postal_code, city: c.city, email: c.email, phone: c.phone, siret: c.siret },
      project: { name: proj.row.name, site_address: proj.row.site_address, description: proj.row.description, installation_type: proj.row.installation_type, connection_type: proj.row.connection_type, sizing: proj.row.sizing },
      document: documentSnapshot,
      pricing: { mode: "markup", default_margin_rate: MARKUP, category_margin_rates: {} },
      form: null,
    },
    totals: { ...result.totals, total_ht: result.totals.totalHt, total_ttc: result.totals.totalTtc, total_cost: result.totals.totalCost },
    is_locked: false,
  });
  lines.forEach((l, i) => {
    items.push({
      id: uid("b0000007", ++iN), organization_id: ORG, quote_version_id: vid, product_id: l.product?.id ?? null, cost_category: l.category, label: l.label,
      quantity: l.quantity, unit: l.unit, unit_cost_ht: l.unitCost, margin_rate: null, discount_rate: 0, vat_rate: VAT,
      product_snapshot: l.product ? { id: l.product.id, name: l.product.name, brand: l.product.brand, reference: l.product.reference } : {},
      position: i, unit_sale_ht: result.lines[i].unitSale, line_total_ht: result.lines[i].saleHt,
    });
    if (l.connKey) {
      conns.push({ id: uid("b0000008", ++cN), organization_id: ORG, quote_version_id: vid, connection_type: proj.def.connection, item_key: l.connKey, label: l.label, amount_ht: l.unitCost, vat_rate: VAT, source: "manual", notes: null });
    }
  });
  return { vid, totals: result.totals };
}

statuses.forEach((status, idx) => {
  const proj = projects[idx % projects.length];
  const quoteId = uid("b0000005", idx + 1);
  const ageDays = 90 - idx * 4;
  const lines = buildLines(proj.def);
  const twoVersions = idx === 8 || idx === 13; // devis révisés : v1 verrouillée, v2 courante
  let current = addVersion(quoteId, 1, proj, twoVersions ? lines.map((l) => (l.category === "labor" ? { ...l, quantity: l.quantity + 4 } : l)) : lines, ageDays);
  if (twoVersions) {
    lockSql.push(`update quote_versions set is_locked = true where id = ${q(current.vid)};`);
    current = addVersion(quoteId, 2, proj, lines, Math.max(1, ageDays - 6));
  }
  const validDays = status === "expired" ? -10 : status === "draft" || status === "pending" ? 30 : 20;
  quotes.push({
    id: quoteId, organization_id: ORG, project_id: proj.row.id, customer_id: proj.row.customer_id,
    reference: sql(`'DEMO-' || to_char(now(), 'YYYY') || '-${String(idx + 1).padStart(4, "0")}'`), status: "draft", installation_type: proj.row.installation_type,
    current_version: twoVersions ? 2 : 1, valid_until: sql(`current_date + ${validDays}`), total_ht: current.totals.totalHt, total_ttc: current.totals.totalTtc, total_cost: current.totals.totalCost,
    created_by: PROFILE, created_at: ago(ageDays),
  });
  audits.push({ id: uid("b000000a", ++aN), organization_id: ORG, actor_profile_id: PROFILE, action: "quote.created", entity_type: "quote", entity_id: quoteId, metadata: { demo: true }, created_at: ago(ageDays) });
  if (status !== "draft") {
    if (status !== "pending") lockSql.push(`update quote_versions set is_locked = true where id = ${q(current.vid)};`);
    statusSql.push(`update quotes set status = ${q(status)} where id = ${q(quoteId)};`);
    audits.push({ id: uid("b000000a", ++aN), organization_id: ORG, actor_profile_id: PROFILE, action: "quote.status_changed", entity_type: "quote", entity_id: quoteId, metadata: { to: status }, created_at: ago(Math.max(1, ageDays - 2)) });
  }
});

// Sortie ---------------------------------------------------------------------
out.push(`-- GÉNÉRÉ par scripts/generate-seed.ts : ne pas modifier à la main.
-- Entreprise de démonstration 100 % fictive (is_demo = true) : prix, clients et coordonnées sont inventés.
-- Compte de démo : ${DEMO_EMAIL} / ${DEMO_PASSWORD}  (à supprimer en production).
-- Espace client : ${PORTAL_EMAIL} / ${DEMO_PASSWORD}
-- Rejouable : les données de démo précédentes sont d'abord supprimées.
begin;

alter table quote_items disable trigger quote_items_lock;
alter table connection_costs disable trigger connection_costs_lock;
delete from organizations where id = ${q(ORG)};
delete from auth.users where id in (${q(USER)}, ${q(PORTAL_USER)});
alter table quote_items enable trigger quote_items_lock;
alter table connection_costs enable trigger connection_costs_lock;

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new)
values ('00000000-0000-0000-0000-000000000000', ${q(USER)}, 'authenticated', 'authenticated', ${q(DEMO_EMAIL)},
  extensions.crypt(${q(DEMO_PASSWORD)}, extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Démo SolarQuote"}'::jsonb, now(), now(), '', '', '', '');

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
values (${q(USER)}, ${q(USER)}, ${q(USER)}, 'email', ${q({ sub: USER, email: DEMO_EMAIL, email_verified: true })}, now(), now(), now());

-- Compte client (espace client) : ${PORTAL_EMAIL} / ${DEMO_PASSWORD}
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new)
values ('00000000-0000-0000-0000-000000000000', ${q(PORTAL_USER)}, 'authenticated', 'authenticated', ${q(PORTAL_EMAIL)},
  extensions.crypt(${q(DEMO_PASSWORD)}, extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb,
  '{}'::jsonb, now(), now(), '', '', '', '');

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
values (${q(PORTAL_USER)}, ${q(PORTAL_USER)}, ${q(PORTAL_USER)}, 'email', ${q({ sub: PORTAL_USER, email: PORTAL_EMAIL, email_verified: true })}, now(), now(), now());`);

insert("organizations", [{ id: ORG, name: "SolarDémo Énergies (données fictives)", siret: "00000000000000", email: DEMO_EMAIL, phone: "01 00 00 00 00", address: "1 rue de la Démo", postal_code: "69000", city: "Lyon", is_demo: true }]);
insert("profiles", [{ id: PROFILE, auth_user_id: USER, organization_id: ORG, full_name: "Démo SolarQuote", role: "admin", is_active: true }]);
insert("organization_settings", [{
  organization_id: ORG, quote_prefix: "DEMO", next_quote_number: statuses.length + 1, default_margin_mode: "markup", default_margin_rate: MARKUP, labor_hourly_rate: LABOR, travel_cost: TRAVEL,
  rental_rate_daily: 250, quote_validity_days: 30, payment_terms: documentSnapshot.payment_terms, delay_text: documentSnapshot.delay_text, bank_details: documentSnapshot.bank_details,
  terms_and_conditions: documentSnapshot.terms_and_conditions,
}]);
insert("subscriptions", [{ organization_id: ORG, plan: "business", status: "active" }]);
insert("suppliers", suppliers);
insert("products", products);
insert("customers", customers);
insert("customer_accounts", [{ id: uid("b0000011", 1), organization_id: ORG, customer_id: customers[0].id, auth_user_id: PORTAL_USER, email: PORTAL_EMAIL, is_active: true }]);
insert("projects", projects.map((p) => p.row));
insert("cost_templates", costTemplates);
insert("quotes", quotes);
insert("quote_versions", versions);
insert("quote_items", items);
insert("connection_costs", conns);
out.push(...lockSql, ...statusSql);
insert("audit_logs", audits);

// RH et SAV de démonstration (valeurs fictives, droits à congés d'exemple uniquement).
const EMP = (n: number) => uid("b000000b", n);
const LT = (n: number) => uid("b000000c", n);
const people: [string, string, string, string, number | null][] = [
  ["Camille Demo", "Directrice", "Direction", "cdi", null],
  ["Julien Exemple", "Responsable technique", "Technique", "cdi", 1],
  ["Sarah Fictive", "Technicienne SAV", "SAV", "cdi", 2],
  ["Karim Test", "Technicien installateur", "Technique", "cdd", 2],
  ["Léa Modèle", "Commerciale", "Ventes", "cdi", 1],
  ["Noa Stagiaire", "Assistant projet", "Technique", "internship", 2],
];
insert("employees", people.map(([full_name, job_title, department, contract_type, mgr], i) => ({
  id: EMP(i + 1), organization_id: ORG, profile_id: i === 0 ? PROFILE : null, full_name, job_title, department, contract_type,
  email: `salarie${i + 1}@exemple-demo.example`, hire_date: sql(`current_date - ${200 + i * 90}`), manager_id: mgr ? EMP(mgr) : null,
  notes: "Salarié fictif de démonstration.",
})));
insert("leave_types", [
  { id: LT(1), organization_id: ORG, name: "Congés payés (exemple)", color: "#16a34a", annual_days: 25 },
  { id: LT(2), organization_id: ORG, name: "Récupération (exemple)", color: "#0369a1", annual_days: 5 },
  { id: LT(3), organization_id: ORG, name: "Maladie", color: "#be185d", annual_days: null },
]);
const leaves: [number, number, number, number, string][] = [
  [3, 1, 20, 24, "approved"], [4, 1, 35, 36, "pending"], [5, 2, 6, 7, "approved"], [2, 1, 50, 54, "pending"], [6, 3, -4, -3, "approved"],
];
insert("leave_requests", leaves.map(([e, t, from, to, status], i) => ({
  id: uid("b000000d", i + 1), organization_id: ORG, employee_id: EMP(e), leave_type_id: LT(t),
  start_date: sql(`date_trunc('week', current_date)::date + ${from}`), end_date: sql(`date_trunc('week', current_date)::date + ${to}`),
  days: sql(`business_days(date_trunc('week', current_date)::date + ${from}, date_trunc('week', current_date)::date + ${to})`),
  status, reason: "Demande fictive de démonstration.",
})));

const TK = (n: number) => uid("b000000e", n);
const tickets: [string, string, string, string, string, number, number | null][] = [
  ["Onduleur en défaut après orage", "incident", "urgent", "in_progress", "Voyant rouge fixe, production nulle depuis la veille.", 1, 6],
  ["Contrôle annuel de l'installation", "maintenance", "normal", "assigned", "Visite de maintenance préventive.", 2, 20],
  ["Panneau fissuré - recours garantie", "warranty", "high", "waiting_customer", "Photos demandées au client.", 3, 3],
  ["Question sur la lecture du compteur", "question", "low", "resolved", "Explications fournies par téléphone.", 4, 40],
  ["Perte de communication monitoring", "incident", "high", "open", "L'application de suivi n'affiche plus les données.", 5, 1],
  ["Remplacement de connecteur MC4", "maintenance", "normal", "closed", "Intervention terminée.", 6, 60],
];
insert("service_tickets", tickets.map(([title, kind, priority, status, description, c, age], i) => ({
  id: TK(i + 1), organization_id: ORG, customer_id: customers[c - 1].id, title: `${title} (démo)`, kind, priority, status, description,
  assigned_to: status === "open" ? null : PROFILE, created_by: PROFILE,
  created_at: ago(age ?? 1), due_at: priority === "urgent" ? ago(0) : priority === "high" ? sql("now() + interval '2 days'") : null,
})));
insert("ticket_comments", [
  { id: uid("b000000f", 1), organization_id: ORG, ticket_id: TK(1), author_id: PROFILE, body: "Intervention planifiée, pièce de rechange à vérifier." },
  { id: uid("b000000f", 2), organization_id: ORG, ticket_id: TK(3), author_id: PROFILE, body: "Client relancé pour les photos du panneau." },
]);
insert("interventions", [
  { id: uid("b0000010", 1), organization_id: ORG, ticket_id: TK(1), technician_id: PROFILE, scheduled_at: sql("now() + interval '1 day'"), duration_minutes: 120, status: "planned" },
  { id: uid("b0000010", 2), organization_id: ORG, ticket_id: TK(6), technician_id: PROFILE, scheduled_at: ago(58), duration_minutes: 45, status: "done", report: "Connecteur remplacé, test de continuité OK (données fictives)." },
]);
out.push("commit;\n");

writeFileSync(new URL("../supabase/seed.sql", import.meta.url), out.join("\n\n"));
console.log(`seed.sql : ${customers.length} clients, ${projects.length} projets, ${quotes.length} devis, ${versions.length} versions, ${products.length} produits`);
