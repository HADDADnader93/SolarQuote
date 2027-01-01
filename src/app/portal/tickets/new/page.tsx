import { Suspense } from "react";
import { requirePortal } from "@/lib/auth/portal";
import { PageHeader } from "@/components/ui/layout-bits";
import { PortalTicketForm } from "@/components/forms/portal-forms";
import { portalProjects } from "@/server/queries/portal";

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Chargement…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const { supabase } = await requirePortal();
  const projects = await portalProjects(supabase);
  return (
    <div className="max-w-2xl space-y-4">
      <PageHeader title="Nouvelle demande d'assistance" />
      <PortalTicketForm projects={projects.map((p) => ({ value: p.id, label: p.name }))} />
    </div>
  );
}
