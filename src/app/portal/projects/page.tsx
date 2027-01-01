import { Suspense } from "react";
import { requirePortal } from "@/lib/auth/portal";
import { INSTALLATION_TYPES, formatDate } from "@/lib/constants";
import { Empty, PageHeader, Table } from "@/components/ui/layout-bits";
import { portalProjects } from "@/server/queries/portal";

const STATUS: Record<string, string> = { study: "Étude", in_progress: "En cours de réalisation" };

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Chargement…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const { supabase } = await requirePortal();
  const projects = await portalProjects(supabase);
  return (
    <div className="space-y-4">
      <PageHeader title="Mes projets" />
      {!projects.length ? (
        <Empty>Aucun projet pour le moment.</Empty>
      ) : (
        <Table head={["Projet", "Type", "Adresse du chantier", "Puissance", "Date", "Avancement"]}>
          {projects.map((p) => (
            <tr key={p.id}>
              <td className="px-4 py-3 font-medium">{p.name}</td>
              <td className="px-4 py-3">{INSTALLATION_TYPES[p.installation_type as keyof typeof INSTALLATION_TYPES] ?? p.installation_type}</td>
              <td className="px-4 py-3">{p.site_address ?? "—"}</td>
              <td className="px-4 py-3">{p.total_kwc ? `${p.total_kwc} kWc` : "—"}</td>
              <td className="px-4 py-3">{formatDate(p.project_date)}</td>
              <td className="px-4 py-3">{STATUS[p.status] ?? p.status}</td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
