import Link from "next/link";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { hasFeature } from "@/lib/billing/plans";
import { getSubscription } from "@/server/services/org-context";
import { computeDashboardStats, type QuoteRow } from "@/server/services/dashboard-stats";
import { isCurrency, money } from "@/lib/constants";
import { RevenueChart, TypeChart } from "@/components/dashboard/charts";


const STATUS_LABELS: Record<string, string> = {
  draft: "Brouillon",
  pending: "En attente",
  sent: "Envoyé",
  viewed: "Consulté",
  accepted: "Accepté",
  rejected: "Refusé",
  expired: "Expiré",
};

export default function DashboardPage(props: PageProps<"/dashboard">) {
  return (
    <Suspense fallback={<p className="text-sm text-gray-500">Chargement des statistiques…</p>}>
      <DashboardContent searchParams={props.searchParams} />
    </Suspense>
  );
}

async function DashboardContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { currency: cp } = await searchParams;
  const { supabase, profile } = await requireSession();
  await supabase.rpc("expire_overdue_quotes");
  const stats = hasFeature((await getSubscription(profile.organizationId)).plan, "statistics");
  // RLS limite automatiquement les lignes à l'entreprise de l'utilisateur.
  const { data, error } = await supabase
    .from("quotes")
    .select("reference, status, currency, total_ht, total_cost, installation_type, created_at, customers(name)")
    .order("created_at", { ascending: false });

  if (error) {
    return <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">Impossible de charger les statistiques.</p>;
  }

  const rows = (data ?? []) as unknown as (QuoteRow & { reference: string; customers: { name: string } | null })[];
  const used = [...new Set(rows.map((r) => r.currency ?? "EUR"))];
  const currency = typeof cp === "string" && isCurrency(cp) ? cp : used.includes("EUR") || !used.length ? "EUR" : used[0];
  const eur = (v: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency, maximumFractionDigits: 0 }).format(v);
  const s = computeDashboardStats(rows, currency);

  const advanced = ["Chiffre d'affaires potentiel (HT)", "Devis acceptés (HT)", "Marge estimée", "Taux de conversion"];
  const cards = [
    { label: "Devis au total", href: "/quotes", value: String(s.total) },
    { label: "Brouillons", href: "/quotes?status=draft", value: String(s.draft) },
    { label: "Envoyés", href: "/quotes?status=sent", value: String(s.sent) },
    { label: "Acceptés", href: "/quotes?status=accepted", value: String(s.accepted) },
    { label: "Refusés", href: "/quotes?status=rejected", value: String(s.rejected) },
    { label: "Chiffre d'affaires potentiel (HT)", href: "/quotes", value: eur(s.potentialRevenue) },
    { label: "Devis acceptés (HT)", href: "/quotes?status=accepted", value: eur(s.acceptedTotal) },
    { label: "Marge estimée", href: "/quotes?status=accepted", value: eur(s.estimatedMargin) },
    { label: "Taux de conversion", href: "/quotes", value: `${(s.conversionRate * 100).toFixed(0)} %` },
  ].filter((c) => stats || !advanced.includes(c.label));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold text-solar-dark">Tableau de bord</h1>
        {used.length > 1 && (
          <nav className="flex gap-2 text-sm" aria-label="Devise des montants">
            {used.map((c) => (
              <Link key={c} href={`/dashboard?currency=${c}`} className={`rounded-full border px-3 py-1 ${c === currency ? "border-solar bg-solar text-white" : "border-line bg-white hover:bg-gray-50"}`}>{c}</Link>
            ))}
          </nav>
        )}
      </div>
      {used.length > 1 && <p className="text-xs text-gray-500">Les montants sont affichés dans une seule devise à la fois (aucune conversion). Les nombres de devis incluent toutes les devises.</p>}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Statistiques">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="block rounded-xl border border-line bg-white p-5 shadow-sm transition hover:border-solar hover:shadow-md">
            <p className="text-sm text-gray-500">{c.label}</p>
            <p className="mt-2 text-2xl font-semibold">{c.value}</p>
          </Link>
        ))}
      </section>

      {!stats && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Statistiques détaillées (chiffre d&apos;affaires, marge, conversion, graphiques) : formule Pro ou supérieure.</p>}

      {stats && <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-line bg-white p-5 shadow-sm">
          <h2 className="mb-2 font-medium">Chiffre d&apos;affaires mensuel (devis acceptés)</h2>
          <RevenueChart data={s.monthlyRevenue} currency={currency} />
        </div>
        <div className="rounded-xl border border-line bg-white p-5 shadow-sm">
          <h2 className="mb-2 font-medium">Devis par type d&apos;installation</h2>
          <TypeChart data={s.byType} />
        </div>
      </section>}

      <section className="rounded-xl border border-line bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-line p-5"><h2 className="font-medium">Derniers devis</h2><Link href="/quotes" className="text-sm text-solar-dark hover:underline">Voir tous les devis →</Link></div>
        {rows.length === 0 ? (
          <p className="p-5 text-sm text-gray-500">Aucun devis pour le moment.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-5 py-3">Référence</th>
                  <th className="px-5 py-3">Client</th>
                  <th className="px-5 py-3">Statut</th>
                  <th className="px-5 py-3 text-right">Total HT</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 5).map((q) => (
                  <tr key={q.reference} className="border-t border-line">
                    <td className="px-5 py-3 font-medium">{q.reference}</td>
                    <td className="px-5 py-3">{q.customers?.name ?? "—"}</td>
                    <td className="px-5 py-3">{STATUS_LABELS[q.status] ?? q.status}</td>
                    <td className="px-5 py-3 text-right">{money(Number(q.total_ht), q.currency ?? "EUR")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
