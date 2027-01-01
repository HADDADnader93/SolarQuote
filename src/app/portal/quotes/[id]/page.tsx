import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requirePortal } from "@/lib/auth/portal";
import { formatDate, money } from "@/lib/constants";
import { Card, Dl, PageHeader, Table } from "@/components/ui/layout-bits";
import { StatusBadge } from "@/components/ui/status-badge";
import { buttonCls } from "@/components/ui/primitives";
import { QuoteResponse } from "@/components/forms/portal-forms";
import { createAdminClient } from "@/lib/supabase/admin";
import { portalQuote } from "@/server/queries/portal";

export default function Page(props: PageProps<"/portal/quotes/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Chargement…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, overview } = await requirePortal();
  const q = await portalQuote(supabase, id);
  if (!q) notFound();

  const { data: org } = await createAdminClient().from("organizations").select("name, phone, email").eq("id", overview.organization_id).maybeSingle();

  const today = new Date().toISOString().slice(0, 10);
  const expired = q.valid_until != null && q.valid_until < today;
  const answerable = (q.status === "sent" || q.status === "viewed") && !expired;
  const cur = q.currency;

  return (
    <div className="space-y-4">
      <PageHeader
        title={`Devis ${q.reference}`}
        subtitle={q.project_name ?? undefined}
        actions={<a className={buttonCls} href={`/api/portal/quotes/${q.id}/pdf`}>Télécharger le PDF</a>}
      />
      <Card>
        <Dl
          items={[
            ["Statut", <StatusBadge key="s" status={q.status} />],
            ["Valable jusqu'au", q.valid_until ? formatDate(q.valid_until) : "—"],
            ["Émis le", formatDate(q.created_at)],
            ["Version", String(q.version)],
          ]}
        />
        {q.customer_response_at && (
          <p className="mt-4 rounded-lg bg-gray-50 p-3 text-sm">
            Votre réponse du {formatDate(q.customer_response_at)}{q.customer_response_comment ? ` : « ${q.customer_response_comment} »` : "."}
          </p>
        )}
        {q.status !== "accepted" && q.status !== "rejected" && expired && (
          <p role="status" className="mt-4 rounded-lg bg-orange-50 p-3 text-sm text-orange-800">Ce devis n&apos;est plus valable. Contactez votre interlocuteur pour obtenir une mise à jour.</p>
        )}
      </Card>

      <Card title="Détail">
        <Table head={["Désignation", "Qté", "Prix unitaire HT", "Remise", "TVA", "Total HT"]}>
          {q.items.map((i, n) => (
            <tr key={n}>
              <td className="px-4 py-3">{i.label}</td>
              <td className="px-4 py-3">{i.quantity} {i.unit}</td>
              <td className="px-4 py-3">{money(i.unit_sale_ht, cur)}</td>
              <td className="px-4 py-3">{i.discount_rate ? `${i.discount_rate} %` : "—"}</td>
              <td className="px-4 py-3">{i.vat_rate} %</td>
              <td className="px-4 py-3">{money(i.line_total_ht, cur)}</td>
            </tr>
          ))}
        </Table>
        <dl className="ml-auto mt-4 w-full max-w-xs space-y-1 text-sm">
          <div className="flex justify-between"><dt>Total HT</dt><dd>{money(q.total_ht, cur)}</dd></div>
          <div className="flex justify-between"><dt>TVA</dt><dd>{money(q.total_vat, cur)}</dd></div>
          <div className="flex justify-between border-t border-line pt-1 text-base font-semibold"><dt>Total TTC</dt><dd>{money(q.total_ttc, cur)}</dd></div>
        </dl>
        {q.notes && <p className="mt-4 whitespace-pre-line text-sm text-slate-600">{q.notes}</p>}
      </Card>

      {(org?.phone || org?.email) && (
        <p className="rounded-lg bg-gray-50 p-3 text-sm">
          Une question sur ce devis ? Contactez {org.name}
          {org.phone && <> au <a className="font-medium underline" href={`tel:${org.phone.replace(/\s/g, "")}`}>{org.phone}</a></>}
          {org.phone && org.email && " ou par e-mail : "}
          {!org.phone && org.email && " par e-mail : "}
          {org.email && <a className="font-medium underline" href={`mailto:${org.email}`}>{org.email}</a>}.
        </p>
      )}

      {answerable && (
        <Card title="Votre réponse">
          <QuoteResponse quoteId={q.id} />
        </Card>
      )}
    </div>
  );
}
