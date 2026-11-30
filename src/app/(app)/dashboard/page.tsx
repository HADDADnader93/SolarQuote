import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { hasFeature } from "@/lib/billing/plans";
import { getSubscription } from "@/server/services/org-context";
import { computeDashboardStats, type QuoteRow } from "@/server/services/dashboard-stats";
import { RevenueChart, TypeChart } from "@/components/dashboard/charts";

const eur = (v: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(v);

const STATUS_LABELS: Record<string, string> = {
  draft: "Brouillon",
  pending: "En attente",
  sent: "Envoyé",
  viewed: "Consulté",
  accepted: "Accepté",
  rejected: "Refusé",
  expired: "Expiré",
};

export default function DashboardPage() {
  return (
    <Suspense fallback={<p className="text-sm text-gray-500">Chargement des statistiques…</p>}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const { supabase, profile } = await requireSession();
  await supabase.rpc("expire_overdue_quotes");
  const stats = hasFeature((await getSubscription(profile.organizationId)).plan, "statistics");
  // RLS limite automatiquement les lignes à l'entreprise de l'utilisateur.
  const { data, error } = await supabase
    .from("quotes")
    .select("reference, status, total_ht, total_cost, installation_type, created_at, customers(name)")
    .order("created_at", { ascending: false });

  if (error) {
    return <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">Impossible de charger les statistiques.</p>;
  }

  const rows = (data ?? []) as unknown as (QuoteRow & { reference: string; customers: { name: string } | null })[];
  const s = computeDashboardStats(rows);

  const advanced = ["Chiffre d'affaires potentiel (HT)", "Devis acceptés (HT)", "Marge estimée", "Taux de conversion"];
  const cards = [
    { label: "Devis au total", value: String(s.total) },
    { label: "Brouillons", value: String(s.draft) },
    { label: "Envoyés", value: String(s.sent) },
    { label: "Acceptés", value: String(s.accepted) },
    { label: "Refusés", value: String(s.rejected) },
    { label: "Chiffre d'affaires potentiel (HT)", value: eur(s.potentialRevenue) },
    { label: "Devis acceptés (HT)", value: eur(s.acceptedTotal) },
    { label: "Marge estimée", value: eur(s.estimatedMargin) },
    { label: "Taux de conversion", value: `${(s.conversionRate * 100).toFixed(0)} %` },
  ].filter((c) => stats || !advanced.includes(c.label));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-solar-dark">Tableau de bord</h1>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Statistiques">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border border-line bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">{c.label}</p>
            <p className="mt-2 text-2xl font-semibold">{c.value}</p>
          </div>
        ))}
      </section>

      {!stats && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Statistiques détaillées (chiffre d&apos;affaires, marge, conversion, graphiques) : formule Pro ou supérieure.</p>}

      {stats && <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-line bg-white p-5 shadow-sm">
          <h2 className="mb-2 font-medium">Chiffre d&apos;affaires mensuel (devis acceptés)</h2>
          <RevenueChart data={s.monthlyRevenue} />
        </div>
        <div className="rounded-xl border border-line bg-white p-5 shadow-sm">
          <h2 className="mb-2 font-medium">Devis par type d&apos;installation</h2>
          <TypeChart data={s.byType} />
        </div>
      </section>}

      <section className="rounded-xl border border-line bg-white shadow-sm">
        <h2 className="border-b border-line p-5 font-medium">Derniers devis</h2>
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
                    <td className="px-5 py-3 text-right">{eur(Number(q.total_ht))}</td>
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
