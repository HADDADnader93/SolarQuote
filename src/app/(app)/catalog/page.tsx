import { StockBadge } from "@/components/catalog/stock-badge";
import Link from "next/link";
import { Plus } from "lucide-react";
import { canWrite, requireSession } from "@/lib/auth/session";
import { eur, PRODUCT_CATEGORIES } from "@/lib/constants";
import { Empty, Loading, PageHeader, Table } from "@/components/ui/layout-bits";
import { LinkButton } from "@/components/ui/primitives";
import { LiveSearch } from "@/components/forms/live-search";
import { count, Donut } from "@/components/ui/stats";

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
    .select("id, name, brand, reference, category, purchase_price_ht, sale_price_ht, vat_rate, unit, track_stock, stock_qty, stock_alert_qty, suppliers(name)")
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
          <div className="max-w-2xl"><Donut title="Produits par catégorie" centerLabel="produits" data={count(data, (p) => p.category).slice(0, 8)} /></div>
        </>
      )}
      <LiveSearch placeholder="Nom, marque, référence" label="Rechercher un produit" filter={{ name: "category", label: "Toutes les catégories", options: [...PRODUCT_CATEGORIES] }} />
      {error ? (
        <p role="alert" className="text-sm text-red-700">Chargement impossible.</p>
      ) : !data?.length ? (
        <Empty>Aucun produit.</Empty>
      ) : (
        <Table head={["Produit", "Catégorie", "Fournisseur", "Achat HT", "Vente HT", "TVA", "Unité", "Stock"]}>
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
                <td className="px-4 py-3"><StockBadge p={{ track_stock: p.track_stock, stock_qty: Number(p.stock_qty), stock_alert_qty: Number(p.stock_alert_qty) }} /></td>
              </tr>
            );
          })}
        </Table>
      )}
    </div>
  );
}
