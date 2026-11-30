import { redirect } from "next/navigation";
import { Suspense } from "react";
import { canWrite, requireSession } from "@/lib/auth/session";
import { CustomerForm } from "@/components/forms/customer-form";
import { PageHeader } from "@/components/ui/layout-bits";

export default function NewCustomerPage() {
  return (
    <Suspense>
      <Guard />
    </Suspense>
  );
}

async function Guard() {
  const { profile } = await requireSession();
  if (!canWrite(profile.role)) redirect("/customers");
  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader title="Nouveau client" />
      <CustomerForm id={null} />
    </div>
  );
}
