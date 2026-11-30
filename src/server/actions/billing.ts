"use server";

import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { PLANS, type PlanCode } from "@/lib/billing/plans";
import { getStripe, priceIdForPlan, stripeConfigured } from "@/lib/billing/stripe";
import { getSubscription } from "@/server/services/org-context";

type Res = { error?: string };

async function billingAdmin() {
  const s = await requireSession();
  if (s.profile.role !== "admin") return null;
  return s;
}

export async function startCheckout(plan: PlanCode): Promise<Res> {
  const s = await billingAdmin();
  if (!s) return { error: "Réservé aux administrateurs." };
  if (!(plan in PLANS)) return { error: "Formule inconnue." };
  const price = priceIdForPlan(plan);
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!stripeConfigured() || !price || !site) return { error: "Le paiement n'est pas encore configuré (clés Stripe, identifiants de prix, NEXT_PUBLIC_SITE_URL)." };

  const sub = await getSubscription(s.profile.organizationId);
  if (sub.active && sub.stripeCustomerId) return { error: "Un abonnement est déjà actif : utilisez le portail de facturation pour en changer." };

  let url: string | null;
  try {
    const session = await getStripe().checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price, quantity: 1 }],
      customer: sub.stripeCustomerId ?? undefined,
      customer_email: sub.stripeCustomerId ? undefined : s.user.email,
      client_reference_id: s.profile.organizationId,
      subscription_data: { metadata: { organization_id: s.profile.organizationId, plan } },
      metadata: { organization_id: s.profile.organizationId, plan },
      success_url: `${site}/billing?checkout=success`,
      cancel_url: `${site}/billing/plans`,
    });
    url = session.url;
  } catch {
    return { error: "Impossible de démarrer le paiement." };
  }
  if (!url) return { error: "Impossible de démarrer le paiement." };
  redirect(url);
}

export async function openPortal(): Promise<Res> {
  const s = await billingAdmin();
  if (!s) return { error: "Réservé aux administrateurs." };
  const sub = await getSubscription(s.profile.organizationId);
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!stripeConfigured() || !sub.stripeCustomerId || !site) return { error: "Aucun client Stripe associé à cette entreprise." };
  let url: string;
  try {
    url = (await getStripe().billingPortal.sessions.create({ customer: sub.stripeCustomerId, return_url: `${site}/billing` })).url;
  } catch {
    return { error: "Portail de facturation indisponible." };
  }
  redirect(url);
}
