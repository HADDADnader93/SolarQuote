import Link from "next/link";
import { Suspense } from "react";
import { requirePortal } from "@/lib/auth/portal";
import { money } from "@/lib/constants";
import { Card, Empty } from "@/components/ui/layout-bits";
import { Carousel } from "@/components/ui/carousel";
import { CountUp } from "@/components/ui/count-up";
import { SolarHero } from "@/components/ui/solar-hero";
import { StatusBadge } from "@/components/ui/status-badge";
import { portalQuotes } from "@/server/queries/portal";

const STEPS = [
  { title: "Consultez votre devis", text: "Retrouvez le détail de chaque offre et téléchargez le PDF." },
  { title: "Acceptez ou refusez en ligne", text: "Répondez en un clic, vous pouvez ajouter un commentaire." },
  { title: "Suivez vos projets", text: "Tous vos chantiers et leurs informations au même endroit." },
  { title: "Une question ? Contactez l'assistance", text: "Ouvrez une demande et échangez directement avec l'équipe." },
];

export default function PortalHome() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Chargement…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const { supabase, overview } = await requirePortal();
  const quotes = (await portalQuotes(supabase)).filter((q) => q.status === "sent" || q.status === "viewed");
  const stats = [
    { label: "Devis à examiner", value: overview.quotes_to_answer, href: "/portal/quotes" },
    { label: "Projets", value: overview.projects, href: "/portal/projects" },
    { label: "Demandes d'assistance en cours", value: overview.open_tickets, href: "/portal/tickets" },
  ];
  return (
    <div className="space-y-4">
      <SolarHero title={`Bonjour, ${overview.customer_name}`} subtitle={`Votre espace client ${overview.organization_name}`}>
        {overview.quotes_to_answer > 0 && <Link href="/portal/quotes" className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-solar-dark shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">Voir mes devis ({overview.quotes_to_answer})</Link>}
        <Link href="/portal/tickets/new" className="inline-flex items-center gap-2 rounded-lg border border-white/50 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/15">Besoin d&apos;aide ?</Link>
      </SolarHero>
      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((s, i) => (
          <Link key={s.label} href={s.href} style={{ animationDelay: `${i * 80}ms` }} className="fade-up group relative overflow-hidden rounded-2xl border border-line bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-solar hover:shadow-lg">
            <span className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-solar transition-transform duration-300 group-hover:scale-x-100" />
            <p className="text-3xl font-semibold text-solar-dark"><CountUp value={Number(s.value) || 0} /></p>
            <p className="text-sm text-slate-600">{s.label}</p>
          </Link>
        ))}
      </div>
      <Carousel label="Comment ça marche" slides={STEPS.map((x, i) => (
        <div key={x.title} className="flex items-center gap-4 px-8">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-solar-soft text-lg font-semibold text-solar-dark">{i + 1}</span>
          <div><p className="font-semibold">{x.title}</p><p className="text-sm text-slate-500">{x.text}</p></div>
        </div>
      ))} />
      <Card title="Devis en attente de votre réponse">
        {!quotes.length ? (
          <Empty>Aucun devis en attente.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {quotes.map((q) => (
              <li key={q.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <Link href={`/portal/quotes/${q.id}`} className="font-medium text-solar-dark hover:underline">{q.reference}</Link>
                  <p className="text-xs text-slate-500">{q.project_name}</p>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <span>{money(q.total_ttc, q.currency)} TTC</span>
                  <StatusBadge status={q.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
