import Link from "next/link";
import { Plus } from "lucide-react";
import { Suspense } from "react";
import { canWrite, requireSession } from "@/lib/auth/session";
import { formatDate, money } from "@/lib/constants";
import { QUOTE_STATUS_LABELS } from "@/lib/quote/status";
import { Empty, PageHeader, Table } from "@/components/ui/layout-bits";
import { LinkButton } from "@/components/ui/primitives";
import { StatusBadge } from "@/components/ui/status-badge";

export default function QuotesPage(props: PageProps<"/quotes">) {
  return (
    <Suspense>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { status } = await searchParams;
  const filter = typeof status === "string" && status in QUOTE_STATUS_LABELS ? status : undefined;
  const { supabase, profile } = await requireSession();
  await supabase.rpc("expire_overdue_quotes");

  let query = supabase
    .from("quotes")
    .select("id, reference, status, currency, valid_until, created_at, current_version, projects!project_id(name), customers(name), quote_versions(version, totals)")
    .order("created_at", { ascending: false });
  if (filter) query = query.eq("status", filter);
  const { data, error } = await query;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Devis"
        actions={canWrite(profile.role) && <LinkButton href="/quotes/new"><Plus className="h-4 w-4" /> Nouveau devis</LinkButton>}
      />
      <nav className="flex flex-wrap gap-2 text-sm" aria-label="Filtrer par statut">
        {[["", "Tous"], ...Object.entries(QUOTE_STATUS_LABELS)].map(([k, label]) => (
          <Link key={k} href={k ? `/quotes?status=${k}` : "/quotes"} className={`rounded-full border px-3 py-1 ${(filter ?? "") === k ? "border-solar bg-solar text-white" : "border-line bg-white hover:bg-gray-50"}`}>{label}</Link>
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
    </div>
  );
}
