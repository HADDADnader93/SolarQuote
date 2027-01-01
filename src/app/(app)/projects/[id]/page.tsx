import Link from "next/link";
import { Pencil } from "lucide-react";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { canWrite, requireSession } from "@/lib/auth/session";
import { CONNECTION_TYPES, formatDate, money, INSTALLATION_TYPES } from "@/lib/constants";
import { deleteProject } from "@/server/actions/projects";
import { Card, Dl, Empty, PageHeader, Table } from "@/components/ui/layout-bits";
import { DeleteForm, LinkButton } from "@/components/ui/primitives";
import { StatusBadge } from "@/components/ui/status-badge";

export default function ProjectPage(props: PageProps<"/projects/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Chargement…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

type Sizing = Record<string, number | string | undefined>;

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireSession();
  const [{ data: p }, { data: quotes }] = await Promise.all([
    supabase.from("projects").select("*, customers(id, name), profiles(full_name)").eq("id", id).maybeSingle(),
    supabase.from("quotes").select("id, reference, status, total_ttc, currency, created_at").eq("project_id", id).order("created_at", { ascending: false }),
  ]);
  if (!p) notFound();
  const customer = p.customers as unknown as { id: string; name: string } | null;
  const owner = p.profiles as unknown as { full_name: string } | null;
  const z = (p.sizing ?? {}) as Sizing;
  const unit = (v: unknown, u: string) => (v == null ? null : `${v} ${u}`);

  return (
    <div className="space-y-4">
      <PageHeader
        title={p.name}
        subtitle={INSTALLATION_TYPES[p.installation_type as keyof typeof INSTALLATION_TYPES]}
        actions={
          canWrite(profile.role) && (
            <>
              <LinkButton href={`/projects/${id}/edit`} ghost><Pencil className="h-4 w-4" aria-hidden />Modifier</LinkButton>
              <DeleteForm action={deleteProject.bind(null, id)} confirm="Supprimer définitivement ce projet ?" />
            </>
          )
        }
      />
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-2">
      <Card title="Informations générales">
        <Dl
          items={[
            ["Client", customer && <Link key="c" className="text-solar-dark hover:underline" href={`/customers/${customer.id}`}>{customer.name}</Link>],
            ["Chantier", p.site_address],
            ["Date", formatDate(p.project_date)],
            ["Commercial", owner?.full_name],
            ["Raccordement", CONNECTION_TYPES[p.connection_type as keyof typeof CONNECTION_TYPES]],
            ["Description", p.description],
          ]}
        />
      </Card>
        </div>
        <div className="space-y-4 lg:col-span-3">
      <Card title="Dimensionnement">
        <Dl
          items={[
            ["Puissance totale", unit(z.total_kwc, "kWc")],
            ["Panneaux", z.panel_count ? `${z.panel_count} × ${z.panel_unit_power_wc ?? "?"} Wc` : null],
            ["Marque / référence", [z.panel_brand, z.panel_reference].filter(Boolean).join(" · ")],
            ["Onduleurs", z.inverter_count ? `${z.inverter_count} × ${z.inverter_power_kw ?? "?"} kW ${z.inverter_type ?? ""}` : z.inverter_type],
            ["Stockage", [z.battery_description, unit(z.storage_power_kw, "kW")].filter(Boolean).join(" · ")],
            ["Surface disponible", unit(z.available_area_m2, "m²")],
            ["Toiture / terrain", z.roof_type],
            ["Orientation / inclinaison", [z.orientation, unit(z.tilt_deg, "°")].filter(Boolean).join(" · ")],
          ]}
        />
      </Card>
      <Card title="Devis">
        {canWrite(profile.role) && <div className="mb-3"><LinkButton href={`/quotes/new?project=${id}`}>Nouveau devis</LinkButton></div>}
        {!quotes?.length ? (
          <Empty>Aucun devis pour ce projet.</Empty>
        ) : (
          <Table head={["Référence", "Statut", "Total TTC", "Créé le"]}>
            {quotes.map((q) => (
              <tr key={q.id}>
                <td className="px-4 py-3 font-medium"><Link className="text-solar-dark hover:underline" href={`/quotes/${q.id}`}>{q.reference}</Link></td>
                <td className="px-4 py-3"><StatusBadge status={q.status} /></td>
                <td className="px-4 py-3">{money(q.total_ttc, q.currency)}</td>
                <td className="px-4 py-3">{formatDate(q.created_at)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
        </div>
      </div>
    </div>
  );
}
