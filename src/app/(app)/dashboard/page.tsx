import Link from "next/link";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { hasFeature } from "@/lib/billing/plans";
import { getSubscription } from "@/server/services/org-context";
import { computeDashboardStats, type QuoteRow } from "@/server/services/dashboard-stats";
import { isCurrency, money } from "@/lib/constants";
import { RevenueChart, TypeChart } from "@/components/dashboard/charts";
import { BarList } from "@/components/ui/stats";
import { isOverdue, isFinal, type Status } from "@/lib/service/tickets";
import { QUOTE_STATUS_LABELS } from "@/lib/quote/status";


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
    .select("id, reference, valid_until, updated_at, status, currency, total_ht, total_cost, installation_type, created_at, customers(name)")
    .order("created_at", { ascending: false });

  if (error) {
    return <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">Impossible de charger les statistiques.</p>;
  }

  const rows = (data ?? []) as unknown as (QuoteRow & { id: string; valid_until: string | null; updated_at: string; reference: string; customers: { name: string } | null })[];
  const used = [...new Set(rows.map((r) => r.currency ?? "EUR"))];
  const currency = typeof cp === "string" && isCurrency(cp) ? cp : used.includes("EUR") || !used.length ? "EUR" : used[0];
  const eur = (v: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency, maximumFractionDigits: 0 }).format(v);
  const s = computeDashboardStats(rows, currency);

  const DAY = 86_400_000;
  const now = new Date().getTime();
  const quoteLink = (q: (typeof rows)[number]) => `/quotes/${q.id}`;
  const stale = rows.filter((q) => ["sent", "viewed"].includes(q.status) && now - new Date(q.updated_at).getTime() >= 7 * DAY);
  const expiring = rows.filter((q) => ["sent", "viewed"].includes(q.status) && q.valid_until && new Date(q.valid_until).getTime() - now <= 7 * DAY && new Date(q.valid_until).getTime() >= now - DAY);
  const oldDrafts = rows.filter((q) => ["draft", "pending"].includes(q.status) && now - new Date(q.updated_at).getTime() >= 3 * DAY);
  const [{ count: nCustomers }, { count: nProducts }, { count: nProjects }, { count: nAccounts }, { data: org }] = await Promise.all([
    supabase.from("customers").select("id", { count: "exact", head: true }),
    supabase.from("products").select("id", { count: "exact", head: true }),
    supabase.from("projects").select("id", { count: "exact", head: true }),
    supabase.from("customer_accounts").select("customer_id", { count: "exact", head: true }),
    supabase.from("organizations").select("siret, vat_number, email, phone, address, city").eq("id", profile.organizationId).maybeSingle(),
  ]);
  const reqMissing = [["e-mail", org?.email], ["téléphone", org?.phone], ["adresse", org?.address], ["ville", org?.city]].filter(([, v]) => !String(v ?? "").trim()).map(([l]) => l as string);
  const optMissing = [["SIRET", org?.siret], ["n° de TVA", org?.vat_number]].filter(([, v]) => !String(v ?? "").trim()).map(([l]) => l as string);
  const steps = [
    {
      done: reqMissing.length === 0,
      title: reqMissing.length === 0 ? "Fiche entreprise renseignée" : "Compléter la fiche de votre entreprise",
      sub: reqMissing.length === 0
        ? optMissing.length ? `Informations essentielles saisies. Facultatif : ${optMissing.join(" et ")}` : "Toutes les informations sont saisies"
        : `Il manque : ${reqMissing.join(", ")}`,
      href: "/settings", cta: "Compléter",
    },
    { done: (nProducts ?? 0) > 0, title: (nProducts ?? 0) > 0 ? "Catalogue démarré" : "Ajouter votre matériel au catalogue", sub: (nProducts ?? 0) > 0 ? `${nProducts} produit${(nProducts ?? 0) > 1 ? "s" : ""} enregistré${(nProducts ?? 0) > 1 ? "s" : ""}` : "Panneaux, onduleurs, structures… avec vos prix d'achat", href: "/catalog/new", cta: "Ajouter" },
    { done: (nCustomers ?? 0) > 0, title: (nCustomers ?? 0) > 0 ? "Premier client créé" : "Créer votre premier client", sub: (nCustomers ?? 0) > 0 ? `${nCustomers} client${(nCustomers ?? 0) > 1 ? "s" : ""} dans votre portefeuille` : "Il pourra recevoir un accès à son espace client", href: "/customers/new", cta: "Créer" },
    { done: (nProjects ?? 0) > 0, title: (nProjects ?? 0) > 0 ? "Projet dimensionné" : "Dimensionner un projet", sub: (nProjects ?? 0) > 0 ? `${nProjects} projet${(nProjects ?? 0) > 1 ? "s" : ""} créé${(nProjects ?? 0) > 1 ? "s" : ""}` : "Puissance, production et raccordement", href: "/projects/new", cta: "Démarrer" },
    { done: rows.length > 0, title: rows.length > 0 ? "Premier devis réalisé" : "Réaliser votre premier devis", sub: rows.length > 0 ? `${rows.length} devis créé${rows.length > 1 ? "s" : ""}` : "Généré automatiquement à partir de votre catalogue", href: "/quotes/new", cta: "Créer" },
    { done: rows.some((q) => !["draft", "pending"].includes(q.status)), title: rows.some((q) => !["draft", "pending"].includes(q.status)) ? "Premier devis envoyé" : "Envoyer un devis à un client", sub: rows.some((q) => !["draft", "pending"].includes(q.status)) ? "Votre client l'a reçu" : "Par e-mail, avec un lien vers son espace", href: "/quotes?status=draft", cta: "Envoyer" },
    { done: (nAccounts ?? 0) > 0, title: (nAccounts ?? 0) > 0 ? "Espace client activé" : "Donner accès à l'espace client", sub: (nAccounts ?? 0) > 0 ? "Vos clients peuvent consulter et accepter en ligne" : "Le client consulte et accepte son devis en ligne", href: "/customers", cta: "Inviter" },
  ];
  const doneCount = steps.filter((x) => x.done).length;
  const nextStep = steps.find((x) => !x.done);
  const pct = Math.round((doneCount / steps.length) * 100);
  const { data: tk } = await supabase.from("service_tickets").select("id, status, due_at");
  const lateTickets = (tk ?? []).filter((t) => !isFinal(t.status as Status) && isOverdue(t as never)).length;
  const todo = [
    { n: stale.length, title: "Devis à relancer", sub: "Sans réponse depuis 7 jours ou plus", href: "/quotes?status=sent", tone: "amber", first: stale[0] },
    { n: expiring.length, title: "Devis bientôt expirés", sub: "Validité dans 7 jours ou moins", href: "/quotes?status=sent", tone: "red", first: expiring[0] },
    { n: oldDrafts.length, title: "Brouillons à finaliser", sub: "Non modifiés depuis 3 jours", href: "/quotes?status=draft", tone: "blue", first: oldDrafts[0] },
    { n: lateTickets, title: "Tickets SAV en retard", sub: "Échéance dépassée", href: "/service", tone: "red" },
  ].filter((t) => t.n > 0);
  const TODO_TONE: Record<string, string> = { amber: "bg-amber-100 text-amber-800", red: "bg-rose-100 text-rose-700", blue: "bg-sky-100 text-sky-700" };
  const openValue = ["draft", "pending", "sent", "viewed", "accepted"].map((st) => ({
    label: QUOTE_STATUS_LABELS[st as keyof typeof QUOTE_STATUS_LABELS] ?? st,
    value: Math.round(rows.filter((q) => q.status === st && (q.currency ?? "EUR") === currency).reduce((a, q) => a + Number(q.total_ht || 0), 0)),
  }));

  const pipeline = [
    { label: "Devis au total", href: "/quotes", value: s.total, tone: "bg-gray-100 text-gray-700", bar: "bg-gray-400", icon: "M4 6h16M4 12h16M4 18h10" },
    { label: "Brouillons", href: "/quotes?status=draft", value: s.draft, tone: "bg-slate-100 text-slate-700", bar: "bg-slate-400", icon: "M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" },
    { label: "Envoyés", href: "/quotes?status=sent", value: s.sent, tone: "bg-sky-100 text-sky-700", bar: "bg-sky-500", icon: "M22 2L11 13M22 2l-7 20-4-9-9-4z" },
    { label: "Acceptés", href: "/quotes?status=accepted", value: s.accepted, tone: "bg-emerald-100 text-emerald-700", bar: "bg-emerald-500", icon: "M20 6L9 17l-5-5" },
    { label: "Refusés", href: "/quotes?status=rejected", value: s.rejected, tone: "bg-rose-100 text-rose-700", bar: "bg-rose-500", icon: "M18 6L6 18M6 6l12 12" },
  ];
  const kpis = stats
    ? [
        { label: "Chiffre d'affaires potentiel (HT)", value: eur(s.potentialRevenue) },
        { label: "Devis acceptés (HT)", value: eur(s.acceptedTotal) },
        { label: "Marge estimée", value: eur(s.estimatedMargin) },
        { label: "Taux de conversion", value: `${(s.conversionRate * 100).toFixed(0)} %`, ratio: s.conversionRate },
      ]
    : [];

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

      {nextStep && (
        <section className="fade-up overflow-hidden rounded-2xl border border-line bg-white shadow-sm" aria-label="Démarrage">
          <div className="flex flex-wrap items-center gap-5 bg-gradient-to-r from-solar-soft to-white p-5">
            <div className="relative h-16 w-16 shrink-0">
              <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90" aria-hidden="true">
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="#e5e7eb" strokeWidth="3.5" />
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--brand-primary, #16a34a)" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={`${pct} 100`} pathLength={100} className="ring-grow" />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold">{pct} %</span>
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold text-gray-800">Bienvenue ! Lancez votre activité en {steps.length - doneCount} étape{steps.length - doneCount > 1 ? "s" : ""}</h2>
              <p className="text-sm text-gray-500">{doneCount} sur {steps.length} réalisées. Chaque étape se valide automatiquement.</p>
            </div>
            <Link href={nextStep.href} className="rounded-lg bg-solar px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-solar-dark">{nextStep.cta} →</Link>
          </div>
          <ol className="divide-y divide-line border-t border-line">
            {steps.map((x) => (
              <li key={x.title}>
                <Link href={x.href} className="flex items-center gap-3 px-5 py-3 transition hover:bg-solar-soft/60">
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${x.done ? "bg-solar text-white" : "border border-gray-300 text-transparent"}`}>✓</span>
                  <span className="min-w-0 flex-1"><span className={`block text-sm font-medium ${x.done ? "text-gray-400 line-through" : ""}`}>{x.title}</span><span className="block text-xs text-gray-500">{x.sub}</span></span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="fade-up rounded-2xl border border-line bg-white shadow-sm" aria-label="À traiter">
        <h2 className="flex items-center gap-2 border-b border-line px-5 py-3.5 font-semibold text-gray-800"><span className="h-4 w-1 rounded-full bg-solar" />À traiter aujourd&apos;hui</h2>
        {todo.length === 0 ? (
          <p className="px-5 py-6 text-sm text-gray-500">✓ Tout est à jour : aucune relance ni échéance en attente.</p>
        ) : (
          <ul className="divide-y divide-line">
            {todo.map((t) => (
              <li key={t.title}>
                <Link href={t.first ? quoteLink(t.first) : t.href} className="flex items-center gap-4 px-5 py-3 transition hover:bg-solar-soft/60">
                  <span className={`flex h-9 min-w-9 items-center justify-center rounded-full px-2 text-sm font-semibold ${TODO_TONE[t.tone]}`}>{t.n}</span>
                  <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{t.title}</span><span className="block text-xs text-gray-500">{t.sub}</span></span>
                  <span className="text-sm text-solar-dark">Traiter →</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {kpis.length > 0 && (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Indicateurs">
          {kpis.map((k, i) => (
            <div key={k.label} style={{ animationDelay: `${i * 80}ms` }} className="fade-up relative overflow-hidden rounded-2xl bg-gradient-to-br from-solar to-solar-dark p-5 text-white shadow-md">
              <div className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10" />
              <p className="text-xs font-medium uppercase tracking-wide text-white/80">{k.label}</p>
              <p className="mt-3 text-3xl font-semibold tabular-nums">{k.value}</p>
              {k.ratio !== undefined && (
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/25">
                  <div className="bar-grow h-full rounded-full bg-white" style={{ width: `${Math.min(100, Math.round(k.ratio * 100))}%` }} />
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-label="Suivi des devis">
        {pipeline.map((c, i) => (
          <Link key={c.label} href={c.href} style={{ animationDelay: `${(i + 4) * 80}ms` }} className="fade-up group relative block overflow-hidden rounded-2xl border border-line bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg">
            <span className={`absolute inset-x-0 top-0 h-1 ${c.bar}`} />
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-500">{c.label}</p>
              <span className={`flex h-8 w-8 items-center justify-center rounded-full ${c.tone}`}>
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={c.icon} /></svg>
              </span>
            </div>
            <p className="mt-3 text-3xl font-semibold tabular-nums">{c.value}</p>
            <p className="mt-2 text-xs text-gray-400 transition group-hover:text-solar-dark">Voir la liste →</p>
          </Link>
        ))}
      </section>

      {!stats && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Statistiques détaillées (chiffre d&apos;affaires, marge, conversion, graphiques) : formule Pro ou supérieure.</p>}

      {stats && <BarList title={`Valeur du pipeline par statut (HT, ${currency})`} data={openValue} unit={` ${currency}`} />}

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
