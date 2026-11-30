export const CUSTOMER_TYPES = {
  individual: "Particulier",
  company: "Entreprise",
  public_body: "Collectivité",
} as const;

export const INSTALLATION_TYPES = {
  residential: "Installation résidentielle",
  commercial: "Installation commerciale",
  industrial: "Installation industrielle",
  ground: "Centrale au sol",
  carport: "Ombrière photovoltaïque",
  self_consumption_surplus: "Autoconsommation avec vente du surplus",
  self_consumption_total: "Autoconsommation sans vente du surplus",
  total_sale: "Vente totale de l'électricité",
  battery: "Installation avec batteries",
} as const;

export const CONNECTION_TYPES = {
  BT: "BT — basse tension",
  MT_HTA: "MT/HTA — moyenne tension",
} as const;

export const PRODUCT_CATEGORIES = [
  "Panneaux photovoltaïques",
  "Onduleurs",
  "Micro-onduleurs",
  "Batteries",
  "Structures de fixation",
  "Rails",
  "Câbles",
  "Connecteurs",
  "Coffrets électriques",
  "Protections",
  "Transformateurs",
  "Cellules HTA",
  "Matériel de sécurité",
  "Accessoires",
] as const;

export const ORIENTATIONS = ["Nord", "Nord-Est", "Est", "Sud-Est", "Sud", "Sud-Ouest", "Ouest", "Nord-Ouest"] as const;

export const eur = (v: number | string | null | undefined) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(Number(v) || 0);

export const formatDate = (d: string | null | undefined) =>
  d ? new Intl.DateTimeFormat("fr-FR").format(new Date(d)) : "—";
