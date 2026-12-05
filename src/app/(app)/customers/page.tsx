import Link from "next/link";
import { Plus } from "lucide-react";
import { canWrite, requireSession } from "@/lib/auth/session";
import { CUSTOMER_TYPES } from "@/lib/constants";
import { Empty, Loading, PageHeader, Table } from "@/components/ui/layout-bits";
import { LinkButton } from "@/components/ui/primitives";
import { BarList, ChartRow, count, Donut, StatGrid } from "@/components/ui/stats";

export default function CustomersPage(props: PageProps<"/customers">) {
  return (
    <Loading>
      <Content searchParams={props.searchParams} />
    </Loading>
  );
}

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { q } = await searchParams;
  const search = typeof q === "string" ? q.trim().replace(/[%,()]/g, "") : "";
  const { supabase, profile } = await requireSession();

  let query = supabase.from("customers").select("id, name, type, city, email, phone").order("name");
  if (search) query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%,city.ilike.%${search}%`);
  const { data, error } = await query;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clients"
        subtitle="Votre portefeuille clients"
        actions={
          canWrite(profile.role) && (
            <LinkButton href="/customers/new">
              <Plus className="h-4 w-4" /> Nouveau client
            </LinkButton>
          )
        }
      />
      {!!data?.length && !search && (
        <>
          <StatGrid items={[
            { label: "Clients", value: data.length, tone: "green" },
            { label: "Particuliers", value: data.filter((c) => c.type === "individual").length, tone: "blue" },
            { label: "Entreprises & collectivités", value: data.filter((c) => c.type !== "individual").length, tone: "amber" },
          ]} />
          <ChartRow>
            <Donut title="Répartition par type" centerLabel="clients" data={count(data, (c) => c.type, CUSTOMER_TYPES)} />
            <BarList title="Villes principales" data={count(data, (c) => c.city?.trim()).filter((d) => d.label !== "—").slice(0, 5)} />
          </ChartRow>
        </>
      )}
      <form className="flex gap-2">
        <input
          name="q"
          defaultValue={search}
          placeholder="Rechercher (nom, email, ville)"
          aria-label="Rechercher un client"
          className="w-full max-w-sm rounded-lg border border-line bg-white px-3 py-2 text-sm shadow-sm focus:border-solar focus:outline-none focus:ring-2 focus:ring-solar/25"
        />
        <button className="rounded-lg border border-line bg-white px-4 text-sm shadow-sm transition hover:bg-gray-50">Rechercher</button>
      </form>
      {error ? (
        <p role="alert" className="text-sm text-red-700">Chargement impossible.</p>
      ) : !data?.length ? (
        <Empty>Aucun client.</Empty>
      ) : (
        <Table head={["Nom", "Type", "Ville", "Email", "Téléphone"]}>
          {data.map((c) => (
            <tr key={c.id}>
              <td className="px-4 py-3 font-medium">
                <Link href={`/customers/${c.id}`} className="text-solar-dark hover:underline">{c.name}</Link>
              </td>
              <td className="px-4 py-3">{CUSTOMER_TYPES[c.type as keyof typeof CUSTOMER_TYPES]}</td>
              <td className="px-4 py-3">{c.city ?? "—"}</td>
              <td className="px-4 py-3">{c.email ?? "—"}</td>
              <td className="px-4 py-3">{c.phone ?? "—"}</td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
