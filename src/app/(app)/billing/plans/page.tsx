import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { PLANS, type PlanCode } from "@/lib/billing/plans";
import { getSubscription } from "@/server/services/org-context";
import { BillingButton } from "@/components/forms/billing-buttons";
import { PageHeader } from "@/components/ui/layout-bits";

export default function PlansPage() {
  return <Suspense><Content /></Suspense>;
}

async function Content() {
  const { profile } = await requireSession();
  if (profile.role !== "admin") redirect("/billing");
  const sub = await getSubscription(profile.organizationId);
  return (
    <div className="space-y-4">
      <PageHeader title="Formules" subtitle="Prix HT par mois" />
      <div className="grid gap-4 md:grid-cols-3">
        {(Object.entries(PLANS) as [PlanCode, (typeof PLANS)[PlanCode]][]).map(([code, p]) => {
          const current = sub.active && sub.plan === code;
          return (
            <section key={code} className={`space-y-3 rounded-xl border bg-white p-5 shadow-sm ${current ? "border-solar" : "border-line"}`}>
              <h2 className="text-lg font-semibold">{p.label}</h2>
              <p className="text-2xl font-bold">{p.priceEur} €<span className="text-sm font-normal text-slate-500"> / mois</span></p>
              <ul className="space-y-1 text-sm text-slate-700">{p.highlights.map((h) => <li key={h}>• {h}</li>)}</ul>
              {current ? <p className="text-sm font-medium text-solar-dark">Formule actuelle</p> : sub.active && sub.stripeCustomerId ? (
                <BillingButton kind="portal" ghost>Changer via le portail</BillingButton>
              ) : (
                <BillingButton kind="checkout" plan={code}>Choisir {p.label}</BillingButton>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
