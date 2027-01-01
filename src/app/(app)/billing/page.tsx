import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { PLANS } from "@/lib/billing/plans";
import { getStripe, stripeConfigured } from "@/lib/billing/stripe";
import { eur, formatDate } from "@/lib/constants";
import { getSubscription, monthStartIso } from "@/server/services/org-context";
import { BillingButton } from "@/components/forms/billing-buttons";
import { Card, Dl, PageHeader, Table } from "@/components/ui/layout-bits";
import { LinkButton } from "@/components/ui/primitives";

const STATUS: Record<string, string> = {
  active: "Actif", trialing: "Période d'essai", past_due: "Paiement en retard", canceled: "Résilié", unpaid: "Impayé",
  incomplete: "Aucun abonnement", incomplete_expired: "Expiré", paused: "En pause",
};

export default function BillingPage(props: PageProps<"/billing">) {
  return <Suspense><Content searchParams={props.searchParams} /></Suspense>;
}

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { checkout } = await searchParams;
  const { supabase, profile } = await requireSession();
  if (profile.role !== "admin" && profile.role !== "accountant") redirect("/dashboard");
  const isAdmin = profile.role === "admin";

  const sub = await getSubscription(profile.organizationId);
  const [{ count: quotes }, { count: members }] = await Promise.all([
    supabase.from("quotes").select("id", { count: "exact", head: true }).gte("created_at", monthStartIso()),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("organization_id", profile.organizationId).eq("is_active", true),
  ]);

  let invoices: { id: string; number: string | null; created: number; total: number; status: string | null; url: string | null }[] = [];
  let invoiceError = false;
  if (sub.stripeCustomerId && stripeConfigured()) {
    try {
      const list = await getStripe().invoices.list({ customer: sub.stripeCustomerId, limit: 12 });
      invoices = list.data.map((i) => ({ id: i.id!, number: i.number, created: i.created, total: i.total / 100, status: i.status, url: i.hosted_invoice_url ?? null }));
    } catch {
      invoiceError = true;
    }
  }

  const plan = PLANS[sub.plan];
  const limit = plan.quotesPerMonth;
  return (
    <div className="space-y-4">
      <PageHeader title="Abonnement" actions={isAdmin && <LinkButton href="/billing/plans">Voir les formules</LinkButton>} />
      {checkout === "success" && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">Paiement reçu. L&apos;activation de votre abonnement peut prendre quelques instants.</p>}
      {!sub.active && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Aucun abonnement actif : la création de devis est suspendue. <Link className="underline" href="/billing/plans">Choisir une formule</Link></p>}
      <Card title="Formule actuelle">
        <Dl items={[
          ["Formule", `${plan.label} — ${plan.priceEur} € / mois`],
          ["Statut", STATUS[sub.status] ?? sub.status],
          ["Prochaine échéance", sub.currentPeriodEnd ? formatDate(sub.currentPeriodEnd) : "—"],
          ["Devis ce mois-ci", limit === null ? `${quotes ?? 0} (illimité)` : `${quotes ?? 0} / ${limit}`],
          ["Utilisateurs actifs", plan.users === null ? `${members ?? 0}` : `${members ?? 0} / ${plan.users}`],
        ]} />
        {isAdmin && sub.stripeCustomerId && <div className="mt-4"><BillingButton kind="portal" ghost>Gérer l&apos;abonnement et les moyens de paiement</BillingButton></div>}
      </Card>
      {sub.stripeCustomerId && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">Factures</h2>
          {invoiceError ? <p role="alert" className="text-sm text-red-700">Factures indisponibles pour le moment.</p> : !invoices.length ? <p className="text-sm text-slate-500">Aucune facture.</p> : (
            <Table head={["N°", "Date", "Montant", "Statut", ""]}>
              {invoices.map((i) => (
                <tr key={i.id}>
                  <td className="px-4 py-3">{i.number ?? "—"}</td>
                  <td className="px-4 py-3">{formatDate(new Date(i.created * 1000).toISOString())}</td>
                  <td className="px-4 py-3">{eur(i.total)}</td>
                  <td className="px-4 py-3">{i.status ?? "—"}</td>
                  <td className="px-4 py-3">{i.url && <a className="text-solar-dark hover:underline" href={i.url} target="_blank" rel="noopener noreferrer">Voir</a>}</td>
                </tr>
              ))}
            </Table>
          )}
        </section>
      )}
    </div>
  );
}
