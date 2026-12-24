import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { ACTIVE_STATUSES, type PlanCode } from "@/lib/billing/plans";

export type Subscription = {
  plan: PlanCode;
  status: string;
  active: boolean;
  currentPeriodEnd: string | null;
  stripeCustomerId: string | null;
};

// Lecture serveur de l'abonnement (la table n'est lisible que par les admins/comptables via RLS).
// Le paramètre orgId doit provenir d'une session déjà vérifiée.
export async function getSubscription(orgId: string): Promise<Subscription> {
  const admin = createAdminClient();
  const [{ data: sub }, { data: org }] = await Promise.all([
    admin.from("subscriptions").select("plan, status, current_period_end, stripe_customer_id").eq("organization_id", orgId).maybeSingle(),
    admin.from("organizations").select("is_demo, email").eq("id", orgId).maybeSingle(),
  ]);
  // Le compte de démo garde tous les accès même si le drapeau is_demo a été perdu (seed rejoué, etc.).
  if (org?.is_demo || org?.email === "demo@solarquote.example" || orgId === "a0000001-0000-4000-8000-000000000001") {
    return { plan: "business", status: "active", active: true, currentPeriodEnd: null, stripeCustomerId: null };
  }
  const status = sub?.status ?? "incomplete";
  return {
    plan: (sub?.plan ?? "starter") as PlanCode,
    status,
    active: ACTIVE_STATUSES.includes(status),
    currentPeriodEnd: sub?.current_period_end ?? null,
    stripeCustomerId: sub?.stripe_customer_id ?? null,
  };
}

export function monthStartIso() {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();
}
