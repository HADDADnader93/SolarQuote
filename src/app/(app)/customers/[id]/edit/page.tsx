import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { canWrite, requireSession } from "@/lib/auth/session";
import { CustomerForm } from "@/components/forms/customer-form";
import { PageHeader } from "@/components/ui/layout-bits";

export default function EditCustomerPage(props: PageProps<"/customers/[id]/edit">) {
  return (
    <Suspense>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireSession();
  if (!canWrite(profile.role)) redirect(`/customers/${id}`);
  const { data } = await supabase.from("customers").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader title={`Modifier ${data.name}`} />
      <CustomerForm id={id} customer={data} />
    </div>
  );
}
