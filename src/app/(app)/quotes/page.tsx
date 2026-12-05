import Link from "next/link";
import { Plus } from "lucide-react";
import { Suspense } from "react";
import { canWrite, requireSession } from "@/lib/auth/session";
import { formatDate, money } from "@/lib/constants";
import { QUOTE_STATUS_LABELS } from "@/lib/quote/status";
import { Empty, PageHeader, Table } from "@/components/ui/layout-bits";
import { LinkButton } from "@/components/ui/primitives";
import { StatusBadge } from "@/components/ui/status-badge";
import { BarList, ChartRow, count, Donut, StatGrid } from "@/components/ui/stats";

export default function QuotesPage(props: PageProps<"/quotes">) {
  return (
    <Suspense>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { status, view } = await searchParams;
  const board = view === "board";
  const filter = typeof status === "string" && status in QUOTE_STATUS_LABELS ? status : undefined;
  const { supabase, profile } = await requireSession();
  await supabase.rpc("expire_overdue_quotes");

  const query = supabase
    .from("quotes")
    .select("id, reference, status, currency, valid_until, created_at, current_version, projects!project_id(name), customers(name), quote_versions(version, totals)")
    .order("created_at", { ascending: false });
  const { data: all, error } = await query;
  const data = filter ? all?.filter((q) => q.status === filter) : all;
  const list = all ?? [];
  const n = (s: string[]) => list.filter((q) => s.includes(q.status)).length;
  const decided = n(["accepted", "rejected"]);
  const customerName = (q: (typeof list)[number]) => (q.customers as unknown as { name: string } | null)?.name;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Devis"
        subtitle="Suivez vos offres de la création à la signature"
        actions={canWrite(profile.role) && <LinkButton href="/quotes/new"><Plus className="h-4 w-4" /> Nouveau devis</LinkButton>}
      />
      {list.length > 0 && (
        <>
          <StatGrid items={[
            { label: "Devis au total", value: list.length, tone: "gray" },
            { label: "En cours chez le client", value: n(["sent", "viewed"]), tone: "blue", hint: "Envoyés ou consultés" },
            { label: "Acceptés", value: n(["accepted"]), tone: "green" },
            { label: "Taux d'acceptation", value: decided ? Math.round((n(["accepted"]) / decided) * 100) : 0, suffix: " %", tone: "amber", hint: "Acceptés / (acceptés + refusés)" },
          ]} />
          <ChartRow>
            <Donut title="Répartition par statut" centerLabel="devis" data={count(list, (q) => q.status, QUOTE_STATUS_LABELS)} />
            <BarList title="Clients avec le plus de devis" data={count(list, customerName).slice(0, 5)} />
          </ChartRow>
        </>
      )}
      <div className="inline-flex rounded-lg border border-line bg-white p-0.5 text-sm shadow-sm" role="tablist" aria-label="Affichage">
        <Link href="/quotes" className={`rounded-md px-3 py-1.5 transition ${!board ? "bg-solar text-white" : "text-gray-600 hover:bg-gray-50"}`}>Liste</Link>
        <Link href="/quotes?view=board" className={`rounded-md px-3 py-1.5 transition ${board ? "bg-solar text-white" : "text-gray-600 hover:bg-gray-50"}`}>Pipeline</Link>
      </div>
      {board ? (
        <div className="grid gap-3 overflow-x-auto pb-2 md:grid-cols-4 xl:grid-cols-6">
          {(["draft", "sent", "viewed", "accepted", "rejected", "expired"] as const).map((st) => {
            const col = list.filter((q) => (st === "draft" ? ["draft", "pending"].includes(q.status) : q.status === st));
            return (
              <div key={st} className="min-w-44 rounded-2xl bg-gray-100/70 p-2">
                <div className="mb-2 flex items-center justify-between px-2 pt-1 text-xs font-semibold uppercase tracking-wide text-gray-500"><span>{QUOTE_STATUS_LABELS[st]}</span><span className="rounded-full bg-white px-2 py-0.5">{col.length}</span></div>
                <div className="space-y-2">
                  {col.map((q) => {
                    const cur = (q.quote_versions as unknown as { version: number; totals: { totalTtc?: number } }[]).find((v) => v.version === q.current_version);
                    return (
                      <Link key={q.id} href={`/quotes/${q.id}`} className="block rounded-xl border border-line bg-white p-3 text-sm shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                        <p className="font-medium text-solar-dark">{q.reference}</p>
                        <p className="truncate text-xs text-gray-500">{customerName(q) ?? "—"}</p>
                        <p className="mt-1 text-sm font-semibold">{cur?.totals?.totalTtc != null ? money(cur.totals.totalTtc, q.currency) : "—"}</p>
                      </Link>
                    );
                  })}
                  {!col.length && <p className="px-2 py-4 text-center text-xs text-gray-400">Aucun devis</p>}
                </div>
              </div>
            );
          })}
        </div>
      ) : (<>
      <nav className="flex flex-wrap gap-2 text-sm" aria-label="Filtrer par statut">
        {[["", "Tous"], ...Object.entries(QUOTE_STATUS_LABELS)].map(([k, label]) => (
          <Link key={k} href={k ? `/quotes?status=${k}` : "/quotes"} className={`rounded-full border px-3.5 py-1 transition ${(filter ?? "") === k ? "border-solar bg-solar text-white shadow-sm" : "border-line bg-white hover:border-solar hover:text-solar-dark"}`}>{label}</Link>
        ))}
      </nav>
      {error ? (
        <p role="alert" className="text-sm text-red-700">Chargement impossible.</p>
      ) : !data?.length ? (
        <Empty>Aucun devis.</Empty>
      ) : (
        <Table head={["Référence", "Client", "Projet", "Statut", "Total TTC", "Validité", "Créé le"]}>
          {data.map((q) => {
            const cur = (q.quote_versions as unknown as { version: number; totals: { totalTtc?: number } }[]).find((v) => v.version === q.current_version);
            return (
              <tr key={q.id}>
                <td className="px-4 py-3 font-medium"><Link className="text-solar-dark hover:underline" href={`/quotes/${q.id}`}>{q.reference}</Link></td>
                <td className="px-4 py-3">{(q.customers as unknown as { name: string } | null)?.name ?? "—"}</td>
                <td className="px-4 py-3">{(q.projects as unknown as { name: string } | null)?.name ?? "—"}</td>
                <td className="px-4 py-3"><StatusBadge status={q.status} /></td>
                <td className="px-4 py-3">{cur?.totals?.totalTtc != null ? money(cur.totals.totalTtc, q.currency) : "—"}</td>
                <td className="px-4 py-3">{formatDate(q.valid_until)}</td>
                <td className="px-4 py-3">{formatDate(q.created_at)}</td>
              </tr>
            );
          })}
        </Table>
      )}
      </>)}
    </div>
  );
}
