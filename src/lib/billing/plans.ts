export type PlanCode = "starter" | "pro" | "business";

export type Feature = "advanced_margins" | "custom_pdf_templates" | "statistics" | "multi_user" | "advanced_connection_costs";

export const PLANS: Record<PlanCode, { label: string; priceEur: number; quotesPerMonth: number | null; users: number | null; features: Feature[]; highlights: string[] }> = {
  starter: {
    label: "Starter",
    priceEur: 49,
    quotesPerMonth: 10,
    users: 1,
    features: [],
    highlights: ["Gestion des clients", "Catalogue matériel", "10 devis par mois", "Export PDF"],
  },
  pro: {
    label: "Pro",
    priceEur: 99,
    quotesPerMonth: 50,
    users: 1,
    features: ["advanced_margins", "custom_pdf_templates", "statistics"],
    highlights: ["Tout Starter", "50 devis par mois", "Calculs avancés et gestion des marges", "Modèles PDF personnalisés", "Statistiques"],
  },
  business: {
    label: "Business",
    priceEur: 199,
    quotesPerMonth: null,
    users: null,
    features: ["advanced_margins", "custom_pdf_templates", "statistics", "multi_user", "advanced_connection_costs"],
    highlights: ["Tout Pro", "Devis illimités", "Utilisateurs multiples et permissions", "Gestion avancée des coûts BT/MT", "Support prioritaire"],
  },
};

export const ACTIVE_STATUSES = ["active", "trialing"];

export const hasFeature = (plan: PlanCode, f: Feature) => PLANS[plan].features.includes(f);

export function quotaReached(plan: PlanCode, createdThisMonth: number) {
  const limit = PLANS[plan].quotesPerMonth;
  return limit !== null && createdThisMonth >= limit;
}

export function seatsReached(plan: PlanCode, activeMembers: number) {
  const limit = PLANS[plan].users;
  return limit !== null && activeMembers >= limit;
}
