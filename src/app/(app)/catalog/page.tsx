import Link from "next/link";
import { Plus } from "lucide-react";
import { canWrite, requireSession } from "@/lib/auth/session";
import { eur, PRODUCT_CATEGORIES } from "@/lib/constants";
import { Empty, Loading, PageHeader, Table } from "@/components/ui/layout-bits";
import { LinkButton } from "@/components/ui/primitives";
import { BarList, ChartRow, count, Donut, StatGrid } from "@/components/ui/stats";

export default function CatalogPage(props: PageProps<"/catalog">) {
  return (
    <Loading>
      <Content searchParams={props.searchParams} />
    </Loading>
  );
}

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().replace(/[%,()]/g, "") : "";
  const category = typeof sp.category === "string" && (PRODUCT_CATEGORIES as readonly string[]).includes(sp.category) ? sp.category : "";
  const { supabase, profile } = await requireSession();

  let query = supabase
    .from("products")
    .select("id, name, brand, reference, category, purchase_price_ht, sale_price_ht, vat_rate, unit, suppliers(name)")
    .order("category")
    .order("name");
  if (category) query = query.eq("category", category);
  if (q) query = query.or(`name.ilike.%${q}%,brand.ilike.%${q}%,reference.ilike.%${q}%`);
  const { data, error } = await query;
  const writer = canWrite(profile.role);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Catalogue matériel"
        subtitle="Produits, prix d'achat et marges"
        actions={
          <>
            <LinkButton href="/catalog/suppliers" ghost>Fournisseurs</LinkButton>
            {writer && (
              <LinkButton href="/catalog/new">
                <Plus className="h-4 w-4" /> Nouveau produit
              </LinkButton>
            )}
          </>
        }
      />
      {!!data?.length && !q && !category && (
        <>
          <StatGrid items={[
            { label: "Produits", value: data.length, tone: "green" },
            { label: "Catégories utilisées", value: new Set(data.map((p) => p.category)).size, tone: "blue" },
            { label: "Marque(s)", value: new Set(data.map((p) => p.brand).filter(Boolean)).size, tone: "amber" },
          ]} />
          <ChartRow>
            <Donut title="Produits par catégorie" centerLabel="produits" data={count(data, (p) => p.category).slice(0, 8)} />
            <BarList title="Marques les plus présentes" data={count(data, (p) => p.brand?.trim()).filter((d) => d.label !== "—").slice(0, 5)} />
          </ChartRow>
        </>
      )}
      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Nom, marque, référence" aria-label="Rechercher un produit" className="rounded-lg border border-line bg-white px-3 py-2 text-sm shadow-sm focus:border-solar focus:outline-none focus:ring-2 focus:ring-solar/25" />
        <select name="category" defaultValue={category} aria-label="Catégorie" className="rounded-lg border border-line bg-white px-3 py-2 text-sm shadow-sm">
          <option value="">Toutes les catégories</option>
          {PRODUCT_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <button className="rounded-lg border border-line bg-white px-4 text-sm shadow-sm transition hover:bg-gray-50">Filtrer</button>
      </form>
      {error ? (
        <p role="alert" className="text-sm text-red-700">Chargement impossible.</p>
      ) : !data?.length ? (
        <Empty>Aucun produit.</Empty>
      ) : (
        <Table head={["Produit", "Catégorie", "Fournisseur", "Achat HT", "Vente HT", "TVA", "Unité"]}>
          {data.map((p) => {
            const supplier = p.suppliers as unknown as { name: string } | null;
            return (
              <tr key={p.id}>
                <td className="px-4 py-3">
                  <Link href={`/catalog/${p.id}`} className="font-medium text-solar-dark hover:underline">{p.name}</Link>
                  <p className="text-xs text-gray-500">{[p.brand, p.reference].filter(Boolean).join(" · ")}</p>
                </td>
                <td className="px-4 py-3">{p.category}</td>
                <td className="px-4 py-3">{supplier?.name ?? "—"}</td>
                <td className="px-4 py-3">{eur(p.purchase_price_ht)}</td>
                <td className="px-4 py-3">{p.sale_price_ht == null ? "—" : eur(p.sale_price_ht)}</td>
                <td className="px-4 py-3">{Number(p.vat_rate)} %</td>
                <td className="px-4 py-3">{p.unit}</td>
              </tr>
            );
          })}
        </Table>
      )}
    </div>
  );
}
