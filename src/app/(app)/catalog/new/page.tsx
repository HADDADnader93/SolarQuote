import { redirect } from "next/navigation";
import { Suspense } from "react";
import { canWrite, requireSession } from "@/lib/auth/session";
import { ProductForm } from "@/components/forms/product-form";
import { PageHeader } from "@/components/ui/layout-bits";

export default function NewProductPage() {
  return (
    <Suspense>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const { supabase, profile } = await requireSession();
  if (!canWrite(profile.role)) redirect("/catalog");
  const { data: suppliers } = await supabase.from("suppliers").select("id, name").order("name");
  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader title="Nouveau produit" />
      <ProductForm id={null} suppliers={suppliers ?? []} />
    </div>
  );
}
