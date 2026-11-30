import { redirect } from "next/navigation";
import { Suspense } from "react";
import { canWrite, requireSession } from "@/lib/auth/session";
import { SupplierForm } from "@/components/forms/supplier-form";
import { PageHeader } from "@/components/ui/layout-bits";

export default function NewSupplierPage() {
  return (
    <Suspense>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const { profile } = await requireSession();
  if (!canWrite(profile.role)) redirect("/catalog/suppliers");
  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader title="Nouveau fournisseur" />
      <SupplierForm id={null} />
    </div>
  );
}
