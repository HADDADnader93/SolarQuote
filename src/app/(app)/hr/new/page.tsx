import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/session";
import { employeeFormOptions } from "@/server/queries/hr";
import { EmployeeForm } from "@/components/forms/hr-forms";

export default function Page() {
  return <Suspense><Content /></Suspense>;
}

async function Content() {
  const { supabase, profile } = await requireSession();
  if (profile.role !== "admin") redirect("/hr");
  const o = await employeeFormOptions(supabase);
  return (
    <div className="max-w-3xl">
      <EmployeeForm id={null} managers={o.managers} profiles={o.allProfiles.filter((p) => !o.linkedProfileIds.has(p.value))} />
    </div>
  );
}
