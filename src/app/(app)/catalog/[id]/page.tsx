import { notFound } from "next/navigation";
import { Suspense } from "react";
import { canWrite, requireSession } from "@/lib/auth/session";
import { deleteProduct } from "@/server/actions/products";
import { ProductForm } from "@/components/forms/product-form";
import { PageHeader } from "@/components/ui/layout-bits";
import { StockPanel } from "@/components/catalog/stock-panel";
import { DeleteForm } from "@/components/ui/primitives";

export default function ProductPage(props: PageProps<"/catalog/[id]">) {
  return (
    <Suspense>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireSession();
  const [{ data: product }, { data: suppliers }] = await Promise.all([
    supabase.from("products").select("*").eq("id", id).maybeSingle(),
    supabase.from("suppliers").select("id, name").order("name"),
  ]);
  if (!product) notFound();

  let datasheetUrl: string | null = null;
  if (product.datasheet_path) {
    const { data } = await supabase.storage.from("datasheets").createSignedUrl(product.datasheet_path, 300);
    datasheetUrl = data?.signedUrl ?? null;
  }
  const writer = canWrite(profile.role);
  const { data: moves } = await supabase.from("stock_movements").select("id, delta, reason, note, created_at, quotes(reference)").eq("product_id", id).order("created_at", { ascending: false }).limit(20);

  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader title={product.name} actions={writer && <DeleteForm action={deleteProduct.bind(null, id)} confirm="Supprimer ce produit ? Les devis existants conservent leurs données." />} />
      {datasheetUrl && (
        <a href={datasheetUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-solar-dark hover:underline">
          Télécharger la fiche technique (PDF)
        </a>
      )}
      {product.track_stock && (
        <StockPanel
          productId={id}
          unit={product.unit}
          qty={Number(product.stock_qty)}
          alertQty={Number(product.stock_alert_qty)}
          canAdjust={writer}
          moves={(moves ?? []).map((m) => ({ id: m.id, delta: Number(m.delta), reason: m.reason, note: m.note, at: m.created_at, quote: (m.quotes as unknown as { reference: string } | null)?.reference ?? null }))}
        />
      )}
      {writer ? (
        <ProductForm id={id} product={product} suppliers={suppliers ?? []} />
      ) : (
        <p className="text-sm text-gray-600">Lecture seule pour votre rôle.</p>
      )}
    </div>
  );
}
