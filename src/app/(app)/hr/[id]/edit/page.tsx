import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { employeeFormOptions } from "@/server/queries/hr";
import { EmployeeForm } from "@/components/forms/hr-forms";

export default function Page(props: PageProps<"/hr/[id]/edit">) {
  return <Suspense><Content params={props.params} /></Suspense>;
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireSession();
  if (profile.role !== "admin") redirect(`/hr/${id}`);
  const { data } = await supabase.from("employees").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const o = await employeeFormOptions(supabase, id);
  const profiles = o.allProfiles.filter((p) => !o.linkedProfileIds.has(p.value) || p.value === data.profile_id);
  return (
    <div className="max-w-3xl">
      <EmployeeForm id={id} employee={data} managers={o.managers} profiles={profiles} />
    </div>
  );
}
