import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { canWrite, requireSession } from "@/lib/auth/session";
import { isEditableInPlace, type QuoteStatus } from "@/lib/quote/status";
import { getSubscription } from "@/server/services/org-context";
import { loadEditorContext, quoteDefaults } from "@/server/queries/quote-editor-data";
import { QuoteEditor } from "@/components/forms/quote-editor";
import { PageHeader } from "@/components/ui/layout-bits";

export default function EditQuotePage(props: PageProps<"/quotes/[id]/edit">) {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Chargement…</p>}>
      <Content params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const forceNew = (await searchParams).newVersion === "1";
  const { supabase, profile } = await requireSession();
  const { data: q } = await supabase.from("quotes").select("id, reference, status, project_id, current_version, valid_until, currency, projects!project_id(connection_type)").eq("id", id).maybeSingle();
  if (!q) notFound();
  if (!canWrite(profile.role) || q.status === "accepted") redirect(`/quotes/${id}`);

  const type = (q.projects as unknown as { connection_type: "BT" | "MT_HTA" }).connection_type;
  const sub = await getSubscription(profile.organizationId);
  const ctx = await loadEditorContext(supabase, profile.organizationId, sub.plan, type);
  const inPlace = isEditableInPlace(q.status as QuoteStatus) && !forceNew;

  return (
    <div className="space-y-4">
      <PageHeader title={`Modifier ${q.reference}`} subtitle={inPlace ? `Version ${q.current_version} (modifiable)` : `La version ${q.current_version} est verrouillée : l'enregistrement créera la version ${q.current_version + 1}`} />
      <QuoteEditor
        projectId={q.project_id}
        quoteId={q.id}
        newVersion={!inPlace}
        defaults={await quoteDefaults(supabase, q, type)}
        products={ctx.products}
        templates={ctx.templates}
        rates={ctx.rates}
        advancedMargins={ctx.advancedMargins}
        advancedConnection={ctx.advancedConnection}
      />
    </div>
  );
}
