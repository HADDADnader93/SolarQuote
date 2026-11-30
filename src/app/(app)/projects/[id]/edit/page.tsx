import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { canWrite, requireSession } from "@/lib/auth/session";
import { loadProjectFormData } from "@/server/queries/project-form-data";
import { ProjectForm } from "@/components/forms/project-form";
import { PageHeader } from "@/components/ui/layout-bits";
import type { ProjectInput } from "@/lib/validation/schemas";

export default function EditProjectPage(props: PageProps<"/projects/[id]/edit">) {
  return (
    <Suspense>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireSession();
  if (!canWrite(session.profile.role)) redirect(`/projects/${id}`);
  const [{ data: p }, formData] = await Promise.all([
    session.supabase.from("projects").select("*").eq("id", id).maybeSingle(),
    loadProjectFormData(session),
  ]);
  if (!p) notFound();

  const defaults: Partial<ProjectInput> = {
    customer_id: p.customer_id,
    name: p.name,
    site_address: p.site_address ?? undefined,
    project_date: p.project_date ?? undefined,
    owner_profile_id: p.owner_profile_id ?? undefined,
    description: p.description ?? undefined,
    installation_type: p.installation_type,
    connection_type: p.connection_type,
    sizing: p.sizing ?? {},
  };
  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader title={`Modifier ${p.name}`} />
      <ProjectForm id={id} defaults={defaults} {...formData} />
    </div>
  );
}
