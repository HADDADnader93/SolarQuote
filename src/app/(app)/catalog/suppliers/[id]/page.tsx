import { notFound } from "next/navigation";
import { Suspense } from "react";
import { canWrite, requireSession } from "@/lib/auth/session";
import { deleteSupplier } from "@/server/actions/suppliers";
import { SupplierForm } from "@/components/forms/supplier-form";
import { PageHeader } from "@/components/ui/layout-bits";
import { DeleteForm } from "@/components/ui/primitives";

export default function SupplierPage(props: PageProps<"/catalog/suppliers/[id]">) {
  return (
    <Suspense>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireSession();
  const { data } = await supabase.from("suppliers").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const writer = canWrite(profile.role);
  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader title={data.name} actions={writer && <DeleteForm action={deleteSupplier.bind(null, id)} confirm="Supprimer ce fournisseur ? Les produits associés seront conservés sans fournisseur." />} />
      {writer ? <SupplierForm id={id} supplier={data} /> : <p className="text-sm text-slate-600">Lecture seule pour votre rôle.</p>}
    </div>
  );
}
