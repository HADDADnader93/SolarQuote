import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { loadPeople } from "@/server/queries/service";
import { TicketForm } from "@/components/forms/service-forms";

export default function Page(props: PageProps<"/service/new">) {
  return <Suspense><Content searchParams={props.searchParams} /></Suspense>;
}

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { customer } = await searchParams;
  const { supabase, profile } = await requireSession();
  if (profile.role === "accountant") redirect("/service");
  const [{ data: customers }, { data: projects }, people] = await Promise.all([
    supabase.from("customers").select("id, name").order("name"),
    supabase.from("projects").select("id, name, customer_id").order("name"),
    loadPeople(supabase),
  ]);
  return (
    <div className="max-w-4xl">
      <TicketForm
        customers={(customers ?? []).map((c) => ({ value: c.id, label: c.name }))}
        projects={(projects ?? []).map((p) => ({ value: p.id, label: p.name, customer: p.customer_id }))}
        people={people}
        defaultCustomer={typeof customer === "string" ? customer : undefined}
      />
    </div>
  );
}
