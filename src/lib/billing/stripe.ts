import "server-only";
import Stripe from "stripe";
import type { PlanCode } from "./plans";

export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY manquante");
  return new Stripe(key);
}

export const stripeConfigured = () => !!process.env.STRIPE_SECRET_KEY;

const PRICE_ENV: Record<PlanCode, string> = {
  starter: "STRIPE_PRICE_STARTER",
  pro: "STRIPE_PRICE_PRO",
  business: "STRIPE_PRICE_BUSINESS",
};

export const priceIdForPlan = (plan: PlanCode) => process.env[PRICE_ENV[plan]] || undefined;

export function planForPriceId(priceId: string | undefined): PlanCode | undefined {
  if (!priceId) return undefined;
  return (Object.keys(PRICE_ENV) as PlanCode[]).find((p) => process.env[PRICE_ENV[p]] === priceId);
}
