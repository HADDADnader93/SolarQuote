import Link from "next/link";
import { Plus } from "lucide-react";
import { Suspense } from "react";
import { canWrite, requireSession } from "@/lib/auth/session";
import { formatDate, INSTALLATION_TYPES } from "@/lib/constants";
import { Empty, PageHeader, Table } from "@/components/ui/layout-bits";
import { LinkButton } from "@/components/ui/primitives";
import { BarList, ChartRow, count, Donut, StatGrid } from "@/components/ui/stats";

export default function ProjectsPage() {
  return (
    <Suspense>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const { supabase, profile } = await requireSession();
  const { data, error } = await supabase
    .from("projects")
    .select("id, name, installation_type, connection_type, project_date, sizing, customers(name)")
    .order("created_at", { ascending: false });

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
      {!!data?.length && (
        <>
          <StatGrid items={[
            { label: "Projets", value: data.length, tone: "green" },
            { label: "Puissance totale étudiée", value: Math.round(data.reduce((a, p) => a + ((p.sizing as { total_kwc?: number } | null)?.total_kwc ?? 0), 0) * 10) / 10, suffix: " kWc", tone: "amber" },
            { label: "Raccordés en BT", value: data.filter((p) => p.connection_type === "BT").length, tone: "blue" },
          ]} />
          <ChartRow>
            <Donut title="Projets par type d'installation" centerLabel="projets" data={count(data, (p) => p.installation_type, INSTALLATION_TYPES)} />
            <BarList title="Puissance par type (kWc)" data={Object.entries(data.reduce<Record<string, number>>((m, p) => { const k = INSTALLATION_TYPES[p.installation_type as keyof typeof INSTALLATION_TYPES] ?? p.installation_type; m[k] = (m[k] ?? 0) + ((p.sizing as { total_kwc?: number } | null)?.total_kwc ?? 0); return m; }, {})).map(([label, value]) => ({ label, value: Math.round(value * 10) / 10 }))} unit=" kWc" />
          </ChartRow>
        </>
      )}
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
