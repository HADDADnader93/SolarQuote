import Link from "next/link";
import { buttonCls } from "@/components/ui/primitives";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { hasFeature } from "@/lib/billing/plans";
import { getSubscription } from "@/server/services/org-context";
import { computeDashboardStats, type QuoteRow } from "@/server/services/dashboard-stats";
import { isCurrency, money } from "@/lib/constants";
import { RevenueChart, TypeChart } from "@/components/dashboard/charts";
import { Tabs } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/ui/status-badge";
import { Carousel } from "@/components/ui/carousel";
import { AppGrid } from "@/components/layout/app-grid";
import { SolarHero } from "@/components/ui/solar-hero";
import { isOverdue, isFinal, type Status } from "@/lib/service/tickets";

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
  const { count: newLeads } = await supabase.from("leads").select("id", { count: "exact", head: true }).eq("status", "new");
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
  const { data: stockRows } = await supabase.from("products").select("track_stock, stock_qty, stock_alert_qty").eq("track_stock", true);
  const lowStock = (stockRows ?? []).filter((p) => Number(p.stock_qty) <= 0 || (Number(p.stock_alert_qty) > 0 && Number(p.stock_qty) <= Number(p.stock_alert_qty))).length;
  const todo = [
    { n: stale.length, title: "Devis à relancer", sub: "Sans réponse depuis 7 jours ou plus", href: "/quotes?status=sent", tone: "amber", first: stale[0] },
    { n: expiring.length, title: "Devis bientôt expirés", sub: "Validité dans 7 jours ou moins", href: "/quotes?status=sent", tone: "red", first: expiring[0] },
    { n: oldDrafts.length, title: "Brouillons à finaliser", sub: "Non modifiés depuis 3 jours", href: "/quotes?status=draft", tone: "blue", first: oldDrafts[0] },
    { n: lowStock, title: "Produits en stock bas", sub: "Rupture ou sous le seuil d'alerte", href: "/catalog", tone: "amber" },
    { n: lateTickets, title: "Tickets SAV en retard", sub: "Échéance dépassée", href: "/service", tone: "red" },
  ].filter((t) => t.n > 0);
  const TODO_TONE: Record<string, string> = { amber: "bg-amber-100 text-amber-800", red: "bg-rose-100 text-rose-700", blue: "bg-sky-100 text-sky-700" };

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

  const TONE_BG: Record<string, string> = { amber: "from-amber-50", red: "from-rose-50", blue: "from-sky-50" };
  const slides: React.ReactNode[] = [
    ...todo.map((t) => (
      <Link key={t.title} href={t.first ? quoteLink(t.first) : t.href} className={`flex items-center gap-4 rounded-xl bg-gradient-to-r ${TONE_BG[t.tone]} to-white px-4 py-3`}>
        <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-2xl font-semibold ${TODO_TONE[t.tone]}`}>{t.n}</span>
        <span><span className="block font-semibold">{t.title}</span><span className="block text-sm text-gray-500">{t.sub}</span><span className="mt-1 block text-sm text-solar-dark">Traiter →</span></span>
      </Link>
    )),
    ...kpis.map((k) => (
      <div key={k.label} className="px-4 py-3">
        <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{k.label}</p>
        <p className="mt-1 text-3xl font-semibold tabular-nums text-solar-dark">{k.value}</p>
        {k.ratio !== undefined && <div className="mt-2 h-2 max-w-xs overflow-hidden rounded-full bg-gray-100"><div className="bar-grow h-full rounded-full bg-solar" style={{ width: `${Math.min(100, Math.round(k.ratio * 100))}%` }} /></div>}
      </div>
    )),
  ];
  if (!slides.length) slides.push(<p key="ok" className="px-4 py-6 text-sm text-gray-500">✓ Aucune relance ni échéance en attente.</p>);

  const dot: Record<string, string> = { "Devis au total": "bg-gray-400", Brouillons: "bg-slate-400", Envoyés: "bg-sky-500", Acceptés: "bg-emerald-500", Refusés: "bg-rose-500" };

  const recent = (
    rows.length === 0 ? (
      <p className="py-6 text-center text-sm text-gray-500">Aucun devis pour le moment.</p>
    ) : (
      <div>
        <p className="mb-1 text-right text-xs text-gray-400 md:hidden" aria-hidden>Faire glisser pour voir la suite →</p>
        <div className="scroll-shadow overflow-x-auto">
        <table className="w-full min-w-[30rem] whitespace-nowrap text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-gray-500">
            <tr><th className="px-3 py-2 font-semibold">Référence</th><th className="px-3 py-2 font-semibold">Client</th><th className="px-3 py-2 font-semibold">Statut</th><th className="px-3 py-2 text-right font-semibold">Total HT</th></tr>
          </thead>
          <tbody className="[&>tr]:border-t [&>tr]:border-line [&>tr]:transition-colors [&>tr:hover]:bg-solar-soft/60">
            {rows.slice(0, 6).map((q) => (
              <tr key={q.id}>
                <td className="px-3 py-2.5 font-medium"><Link href={quoteLink(q)} className="text-solar-dark hover:underline">{q.reference}</Link></td>
                <td className="px-3 py-2.5">{q.customers?.name ?? "—"}</td>
                <td className="px-3 py-2.5"><StatusBadge status={q.status} /></td>
                <td className="px-3 py-2.5 text-right tabular-nums">{money(Number(q.total_ht), q.currency ?? "EUR")}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        <div className="pt-2 text-right"><Link href="/quotes" className="text-sm text-solar-dark hover:underline">Tous les devis →</Link></div>
      </div>
    )
  );
  const tabs = [
    { id: "recent", label: "Derniers devis", count: Math.min(rows.length, 6), content: recent },
    ...(stats
      ? [
          { id: "revenue", label: "Chiffre d'affaires", content: <RevenueChart data={s.monthlyRevenue} currency={currency} /> },
          { id: "types", label: "Types d'installation", content: <TypeChart data={s.byType} /> },
        ]
      : []),
  ];

  return (
    <div className="space-y-4">
      <SolarHero
        title={`Bonjour ${profile.fullName?.split(" ")[0] ?? ""}`.trim()}
        subtitle={todo.length ? `${todo.reduce((a, t) => a + t.n, 0)} point${todo.reduce((a, t) => a + t.n, 0) > 1 ? "s" : ""} à traiter aujourd'hui` : "Tout est à jour. Belle journée !"}
      >
        <Link href="/quotes/new" className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-solar-dark shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">+ Nouveau devis</Link>
        <Link href="/customers/new" className="inline-flex items-center gap-2 rounded-lg border border-white/50 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/15">+ Nouveau client</Link>
        {used.length > 1 && used.map((c) => (
          <Link key={c} href={`/dashboard?currency=${c}`} className={`rounded-full border px-3 py-1 text-xs ${c === currency ? "border-white bg-white text-solar-dark" : "border-white/50 text-white hover:bg-white/15"}`}>{c}</Link>
        ))}
      </SolarHero>
      <AppGrid role={profile.role} badges={{ "/quotes": stale.length + expiring.length + oldDrafts.length, "/service": lateTickets, "/leads": newLeads ?? 0 }} />
      <Carousel label="Points clés" slides={slides} />
      {used.length > 1 && <p className="text-xs text-gray-500">Les montants sont affichés dans une seule devise à la fois (aucune conversion). Les nombres de devis incluent toutes les devises.</p>}

      <section className="fade-up grid grid-cols-2 divide-x divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white shadow-sm sm:grid-cols-5 sm:divide-y-0 [&>a:last-child:nth-child(odd)]:col-span-2 sm:[&>a:last-child:nth-child(odd)]:col-span-1" aria-label="Suivi des devis">
        {pipeline.map((c) => (
          <Link key={c.label} href={c.href} className="group px-4 py-3 transition hover:bg-solar-soft/60">
            <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-gray-500"><span className={`h-2 w-2 rounded-full ${dot[c.label]}`} />{c.label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-gray-900">{c.value}</p>
          </Link>
        ))}
      </section>
      {!stats && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Statistiques détaillées (chiffre d&apos;affaires, marge, conversion, graphiques) : formule Pro ou supérieure.</p>}

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="min-w-0 lg:col-span-3"><Tabs items={tabs} /></div>

        <div className="min-w-0 space-y-4 lg:col-span-2">
          {nextStep && (
            <section className="fade-up overflow-hidden rounded-2xl border border-line bg-white shadow-sm" aria-label="Démarrage">
              <div className="bg-gradient-to-r from-solar-soft to-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-semibold text-gray-800">Démarrage</h2>
                  <span className="text-sm font-semibold text-solar-dark">{doneCount}/{steps.length}</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/80 ring-1 ring-line">
                  <div className="bar-grow h-full rounded-full bg-solar" style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-3 text-sm font-medium">{nextStep.title}</p>
                <p className="text-xs text-gray-500">{nextStep.sub}</p>
                <Link href={nextStep.href} className={`${buttonCls} mt-3`}>{nextStep.cta} →</Link>
              </div>
              <details className="group border-t border-line">
                <summary className="cursor-pointer list-none px-4 py-2.5 text-sm text-gray-600 hover:bg-gray-50">Voir toutes les étapes</summary>
                <ol className="divide-y divide-line border-t border-line">
                  {steps.map((x) => (
                    <li key={x.title}>
                      <Link href={x.href} className="flex items-center gap-3 px-4 py-2 transition hover:bg-solar-soft/60">
                        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] ${x.done ? "bg-solar text-white" : "border border-gray-300 text-transparent"}`}>✓</span>
                        <span className={`min-w-0 flex-1 truncate text-sm ${x.done ? "text-gray-400 line-through" : ""}`}>{x.title}</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </details>
            </section>
          )}

          <section className="fade-up rounded-2xl border border-line bg-white shadow-sm" aria-label="À traiter">
            <h2 className="flex items-center gap-2 border-b border-line px-4 py-3 font-semibold text-gray-800"><span className="h-4 w-1 rounded-full bg-solar" />À traiter aujourd&apos;hui</h2>
            {todo.length === 0 ? (
              <p className="px-4 py-5 text-sm text-gray-500">✓ Tout est à jour : aucune relance ni échéance en attente.</p>
            ) : (
              <ul className="divide-y divide-line">
                {todo.map((t) => (
                  <li key={t.title}>
                    <Link href={t.first ? quoteLink(t.first) : t.href} className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-solar-soft/60">
                      <span className={`flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-sm font-semibold ${TODO_TONE[t.tone]}`}>{t.n}</span>
                      <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{t.title}</span><span className="block truncate text-xs text-gray-500">{t.sub}</span></span>
                      <span className="text-sm text-solar-dark">→</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
