import { redirect } from "next/navigation";
import { Suspense } from "react";
import { canWrite, requireSession } from "@/lib/auth/session";
import { loadProjectFormData } from "@/server/queries/project-form-data";
import { ProjectForm } from "@/components/forms/project-form";
import { PageHeader } from "@/components/ui/layout-bits";

export default function NewProjectPage() {
  return (
    <Suspense>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const session = await requireSession();
  if (!canWrite(session.profile.role)) redirect("/projects");
  const { customers, members, equipment } = await loadProjectFormData(session);
  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader title="Nouveau projet" />
      {customers.length === 0 ? (
        <p className="text-sm text-gray-600">Créez d&apos;abord un client pour pouvoir créer un projet.</p>
      ) : (
        <ProjectForm id={null} customers={customers} members={members} equipment={equipment} defaultOwner={session.profile.id} />
      )}
    </div>
  );
}
