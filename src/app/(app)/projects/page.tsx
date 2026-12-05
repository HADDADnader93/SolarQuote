import Link from "next/link";
import { Plus } from "lucide-react";
import { Suspense } from "react";
import { canWrite, requireSession } from "@/lib/auth/session";
import { formatDate, INSTALLATION_TYPES } from "@/lib/constants";
import { Empty, PageHeader, Table } from "@/components/ui/layout-bits";
import { LinkButton } from "@/components/ui/primitives";
import { LiveSearch } from "@/components/forms/live-search";
import { count, Donut } from "@/components/ui/stats";

export default function ProjectsPage(props: PageProps<"/projects">) {
  return (
    <Suspense>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { q } = await searchParams;
  const search = typeof q === "string" ? q.trim().replace(/[%,()]/g, "") : "";
  const { supabase, profile } = await requireSession();
  let query = supabase
    .from("projects")
    .select("id, name, installation_type, connection_type, project_date, sizing, customers(name)")
    .order("created_at", { ascending: false });
  if (search) {
    const { data: matches } = await supabase.from("customers").select("id").ilike("name", `%${search}%`).limit(200);
    const ids = (matches ?? []).map((c) => c.id);
    query = ids.length ? query.or(`name.ilike.%${search}%,customer_id.in.(${ids.join(",")})`) : query.ilike("name", `%${search}%`);
  }
  const { data, error } = await query;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projets"
        subtitle="Vos chantiers photovoltaïques"
        actions={
          canWrite(profile.role) && (
            <LinkButton href="/projects/new">
              <Plus className="h-4 w-4" /> Nouveau projet
            </LinkButton>
          )
        }
      />
      {!!data?.length && !search && (
        <>
          <div className="max-w-2xl"><Donut title="Projets par type d'installation" centerLabel="projets" data={count(data, (p) => p.installation_type, INSTALLATION_TYPES)} /></div>
        </>
      )}
      <LiveSearch placeholder="Rechercher (projet ou client)" label="Rechercher un projet" />
      {error ? (
        <p role="alert" className="text-sm text-red-700">Chargement impossible.</p>
      ) : !data?.length ? (
        <Empty>Aucun projet.</Empty>
      ) : (
        <Table head={["Projet", "Client", "Type", "Raccordement", "Puissance", "Date"]}>
          {data.map((p) => {
            const customer = p.customers as unknown as { name: string } | null;
            const kwc = (p.sizing as { total_kwc?: number } | null)?.total_kwc;
            return (
              <tr key={p.id}>
                <td className="px-4 py-3 font-medium"><Link className="text-solar-dark hover:underline" href={`/projects/${p.id}`}>{p.name}</Link></td>
                <td className="px-4 py-3">{customer?.name ?? "—"}</td>
                <td className="px-4 py-3">{INSTALLATION_TYPES[p.installation_type as keyof typeof INSTALLATION_TYPES] ?? p.installation_type}</td>
                <td className="px-4 py-3">{p.connection_type === "BT" ? "BT" : "MT/HTA"}</td>
                <td className="px-4 py-3">{kwc ? `${kwc} kWc` : "—"}</td>
                <td className="px-4 py-3">{formatDate(p.project_date)}</td>
              </tr>
            );
          })}
        </Table>
      )}
    </div>
  );
}
