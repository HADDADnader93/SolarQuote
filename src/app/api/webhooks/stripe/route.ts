import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe, planForPriceId } from "@/lib/billing/stripe";

async function sync(sub: Stripe.Subscription, orgIdHint?: string | null) {
  const admin = createAdminClient();
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  let orgId = sub.metadata?.organization_id || orgIdHint || null;
  if (!orgId) {
    const { data } = await admin.from("subscriptions").select("organization_id").eq("stripe_customer_id", customerId).maybeSingle();
    orgId = data?.organization_id ?? null;
  }
  if (!orgId) return;

  const item = sub.items.data[0];
  const plan = planForPriceId(item?.price.id) ?? (sub.metadata?.plan as string | undefined);
  const end = item?.current_period_end;
  await admin.from("subscriptions").upsert(
    {
      organization_id: orgId,
      ...(plan ? { plan } : {}),
      status: sub.status,
      stripe_customer_id: customerId,
      stripe_subscription_id: sub.id,
      current_period_end: end ? new Date(end * 1000).toISOString() : null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "organization_id" },
  );
}

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret || !signature) return new Response("Bad request", { status: 400 });

  const stripe = getStripe();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(await request.text(), signature, secret);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const s = event.data.object;
        if (s.mode === "subscription" && typeof s.subscription === "string") {
          await sync(await stripe.subscriptions.retrieve(s.subscription), s.client_reference_id);
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await sync(event.data.object);
        break;
    }
  } catch {
    // 500 : Stripe rejouera l'événement.
    return new Response("Handler error", { status: 500 });
  }
  return new Response("ok");
}
