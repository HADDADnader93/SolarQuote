import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { canWrite, requireSession } from "@/lib/auth/session";
import { INSTALLATION_TYPES } from "@/lib/constants";
import { getSubscription } from "@/server/services/org-context";
import { loadEditorContext, newQuoteDefaults } from "@/server/queries/quote-editor-data";
import { QuoteEditor } from "@/components/forms/quote-editor";
import { Empty, PageHeader } from "@/components/ui/layout-bits";

export default function NewQuotePage(props: PageProps<"/quotes/new">) {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Chargement…</p>}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { project: projectParam } = await searchParams;
  const { supabase, profile } = await requireSession();
  if (!canWrite(profile.role)) redirect("/quotes");

  const projectId = typeof projectParam === "string" ? projectParam : undefined;
  if (!projectId) {
    const { data: projects } = await supabase.from("projects").select("id, name, installation_type, customers(name)").order("created_at", { ascending: false });
    return (
      <div className="max-w-3xl space-y-4">
        <PageHeader title="Nouveau devis" subtitle="Choisissez le projet à chiffrer" />
        {!projects?.length ? (
          <Empty>Créez d&apos;abord un projet.</Empty>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line bg-white">
            {projects.map((p) => (
              <li key={p.id}>
                <Link href={`/quotes/new?project=${p.id}`} className="flex justify-between gap-2 p-4 text-sm hover:bg-gray-50">
                  <span className="font-medium">{p.name}</span>
                  <span className="text-slate-500">{(p.customers as unknown as { name: string } | null)?.name} · {INSTALLATION_TYPES[p.installation_type as keyof typeof INSTALLATION_TYPES]}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  const { data: project } = await supabase.from("projects").select("id, name, connection_type, customers(name)").eq("id", projectId).maybeSingle();
  if (!project) redirect("/quotes/new");
  const sub = await getSubscription(profile.organizationId);
  const ctx = await loadEditorContext(supabase, profile.organizationId, sub.plan, project.connection_type);

  return (
    <div className="space-y-4">
      <PageHeader title="Nouveau devis" subtitle={`${project.name} — ${(project.customers as unknown as { name: string } | null)?.name ?? ""}`} />
      {!sub.active && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Abonnement inactif : l&apos;enregistrement sera refusé tant qu&apos;aucune formule n&apos;est active.</p>}
      <QuoteEditor
        projectId={project.id}
        newVersion={false}
        defaults={newQuoteDefaults(ctx.settings, project.connection_type)}
        products={ctx.products}
        templates={ctx.templates}
        rates={ctx.rates}
        advancedMargins={ctx.advancedMargins}
        advancedConnection={ctx.advancedConnection}
      />
    </div>
  );
}
