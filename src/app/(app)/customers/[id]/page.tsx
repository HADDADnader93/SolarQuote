import Link from "next/link";
import { Tabs } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/ui/status-badge";
import { Pencil, Plus } from "lucide-react";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { canWrite, requireSession } from "@/lib/auth/session";
import { CUSTOMER_TYPES, formatDate, money, INSTALLATION_TYPES } from "@/lib/constants";
import { STATUSES, ticketRef, type Status } from "@/lib/service/tickets";
import { deleteCustomer } from "@/server/actions/customers";
import { Card, Dl, Empty, PageHeader, Table } from "@/components/ui/layout-bits";
import { DeleteForm, LinkButton } from "@/components/ui/primitives";
import { CustomerAccess } from "@/components/forms/portal-forms";

export default function CustomerPage(props: PageProps<"/customers/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Chargement…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireSession();
  const [{ data: c }, { data: projects }, { data: quotes }, { data: tickets }, { data: account }] = await Promise.all([
    supabase.from("customers").select("*").eq("id", id).maybeSingle(),
    supabase.from("projects").select("id, name, installation_type, project_date").eq("customer_id", id).order("created_at", { ascending: false }),
    supabase.from("quotes").select("id, reference, status, total_ttc, currency, created_at").eq("customer_id", id).order("created_at", { ascending: false }),
    supabase.from("service_tickets").select("id, ticket_number, title, status").eq("customer_id", id).order("created_at", { ascending: false }).limit(20),
    supabase.from("customer_accounts").select("email, is_active").eq("customer_id", id).maybeSingle(),
  ]);
  if (!c) notFound();
  const writer = canWrite(profile.role);

  return (
    <div className="space-y-4">
      <PageHeader
        title={c.name}
        subtitle={CUSTOMER_TYPES[c.type as keyof typeof CUSTOMER_TYPES]}
        actions={
          writer && (
            <>
              <LinkButton href={`/customers/${id}/edit`} ghost><Pencil className="h-4 w-4" aria-hidden />Modifier</LinkButton>
              <DeleteForm action={deleteCustomer.bind(null, id)} confirm="Supprimer définitivement ce client ?" />
            </>
          )
        }
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-1">
          <Card title="Coordonnées">
            <Dl
              items={[
                ["Adresse", [c.address, [c.postal_code, c.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")],
                ["Email", c.email],
                ["Téléphone", c.phone],
                ["SIRET", c.siret],
                ["Informations complémentaires", c.notes],
              ]}
            />
          </Card>
          {writer && (
            <Card title="Accès au portail client">
              <CustomerAccess customerId={id} email={c.email} account={account} />
            </Card>
          )}
        </div>
        <div className="lg:col-span-2">
          <Tabs
            items={[
              {
                id: "projects",
                label: "Projets",
                count: projects?.length ?? 0,
                content: !projects?.length ? (
                  <Empty>Aucun projet pour ce client.</Empty>
                ) : (
                  <Table head={["Projet", "Type", "Date"]}>
                    {projects.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3"><Link className="text-solar-dark hover:underline" href={`/projects/${p.id}`}>{p.name}</Link></td>
                        <td className="px-4 py-3">{INSTALLATION_TYPES[p.installation_type as keyof typeof INSTALLATION_TYPES] ?? p.installation_type}</td>
                        <td className="px-4 py-3">{formatDate(p.project_date)}</td>
                      </tr>
                    ))}
                  </Table>
                ),
              },
              {
                id: "quotes",
                label: "Devis",
                count: quotes?.length ?? 0,
                content: !quotes?.length ? (
                  <Empty>Aucun devis pour ce client.</Empty>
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
                ),
              },
              {
                id: "tickets",
                label: "SAV",
                count: tickets?.length ?? 0,
                content: (
                  <div className="space-y-3">
                    {!tickets?.length ? (
                      <Empty>Aucun ticket.</Empty>
                    ) : (
                      <Table head={["Réf.", "Titre", "Statut"]}>
                        {tickets.map((t) => (
                          <tr key={t.id}>
                            <td className="px-4 py-3 font-mono text-xs">{ticketRef(t.ticket_number)}</td>
                            <td className="px-4 py-3"><Link className="text-solar-dark hover:underline" href={`/service/${t.id}`}>{t.title}</Link></td>
                            <td className="px-4 py-3">{STATUSES[t.status as Status]}</td>
                          </tr>
                        ))}
                      </Table>
                    )}
                    {profile.role !== "accountant" && <LinkButton href={`/service/new?customer=${id}`} ghost><Plus className="h-4 w-4" aria-hidden />Ouvrir un ticket</LinkButton>}
                  </div>
                ),
              },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
