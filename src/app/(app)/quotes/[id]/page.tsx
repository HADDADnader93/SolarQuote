import Link from "next/link";
import { Pencil } from "lucide-react";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { canWrite, requireSession } from "@/lib/auth/session";
import { canInvoice } from "@/lib/auth/roles";
import { formatDate, money } from "@/lib/constants";
import { isEditableInPlace, nextStatuses, QUOTE_STATUS_LABELS, type QuoteStatus } from "@/lib/quote/status";
import { stockWarnings, warningText } from "@/lib/stock";
import { loadQuoteDocument } from "@/server/services/quote-document";
import { QuoteActions } from "@/components/forms/quote-actions";
import { Card, Dl, PageHeader, Table } from "@/components/ui/layout-bits";
import { LinkButton } from "@/components/ui/primitives";
import { StatusBadge } from "@/components/ui/status-badge";

export default function QuotePage(props: PageProps<"/quotes/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-gray-500">Chargement…</p>}>
      <Content params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const { v } = await searchParams;
  const { supabase, profile } = await requireSession();
  const requested = typeof v === "string" && /^\d+$/.test(v) ? Number(v) : undefined;
  const doc = await loadQuoteDocument(supabase, id, requested);
  if (!doc) notFound();

  const [{ data: versions }, { data: logs }, { data: project }, { data: customer }, { data: account }, { data: invoice }] = await Promise.all([
    supabase.from("quote_versions").select("version, is_locked, created_at, totals").eq("quote_id", id).order("version", { ascending: false }),
    supabase.from("audit_logs").select("id, action, metadata, created_at").eq("entity_type", "quote").eq("entity_id", id).order("created_at", { ascending: false }).limit(30),
    supabase.from("projects").select("id, name, accepted_quote_id").eq("id", doc.quote.project_id).maybeSingle(),
    supabase.from("customers").select("id, name, email").eq("id", doc.quote.customer_id).maybeSingle(),
    supabase.from("customer_accounts").select("is_active").eq("customer_id", doc.quote.customer_id).maybeSingle(),
    supabase.from("invoices").select("id").eq("quote_id", id).maybeSingle(),
  ]);

  const status = doc.quote.status as QuoteStatus;
  // Avant acceptation : matériel qui manquerait en stock. Avertissement seulement.
  let stockIssues: ReturnType<typeof stockWarnings> = [];
  if (!["accepted", "rejected", "expired"].includes(status)) {
    const ids = [...new Set(doc.items.map((i) => i.product_id).filter(Boolean))] as string[];
    if (ids.length) {
      const { data: prods } = await supabase.from("products").select("id, name, unit, track_stock, stock_qty, stock_alert_qty").in("id", ids);
      stockIssues = stockWarnings(doc.items, (prods ?? []).map((p) => ({ ...p, stock_qty: Number(p.stock_qty), stock_alert_qty: Number(p.stock_alert_qty) })));
    }
  }
  const isCurrent = doc.version.version === doc.quote.current_version;
  const t = doc.version.totals;
  const cur = (t.currency as string | undefined) ?? doc.quote.currency;
  const eur = (v: number | string | null | undefined) => money(v, cur);
  const write = canWrite(profile.role);
  const unlockedEdit = isEditableInPlace(status);

  return (
    <div className="space-y-4">
      <PageHeader
        title={`Devis ${doc.quote.reference}`}
        subtitle={`Version ${doc.version.version}${doc.version.is_locked ? " (verrouillée)" : ""}`}
        actions={
          write && isCurrent && status !== "accepted" && (
            unlockedEdit ? <LinkButton href={`/quotes/${id}/edit`}><Pencil className="h-4 w-4" aria-hidden />Modifier</LinkButton> : <LinkButton href={`/quotes/${id}/edit?newVersion=1`}>Créer une nouvelle version</LinkButton>
          )
        }
      />
      <Card>
        <Dl
          items={[
            ["Statut", <StatusBadge key="s" status={status} />],
            ["Client", customer ? <Link key="c" className="text-solar-dark hover:underline" href={`/customers/${customer.id}`}>{customer.name}</Link> : "—"],
            ["Projet", project ? <Link key="p" className="text-solar-dark hover:underline" href={`/projects/${project.id}`}>{project.name}</Link> : "—"],
            ["Valable jusqu'au", formatDate(doc.quote.valid_until)],
            ["Devise", cur === "TND" ? "Dinar tunisien (TND)" : "Euro (EUR)"],
          ]}
        />
      </Card>

      {doc.quote.customer_response_at && (
        <p role="status" className="rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
          Réponse du client le {formatDate(doc.quote.customer_response_at)} via le portail{doc.quote.customer_response_comment ? ` : « ${doc.quote.customer_response_comment} »` : "."}
        </p>
      )}

      {!isCurrent && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Vous consultez une ancienne version. <Link className="underline" href={`/quotes/${id}`}>Voir la version actuelle</Link></p>}

      {stockIssues.length > 0 && (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-semibold">Stock : matériel à surveiller si ce devis est accepté (rien n&apos;est bloqué)</p>
          <ul className="mt-1 list-disc pl-5">{stockIssues.map((w) => <li key={w.productId}>{warningText(w)}</li>)}</ul>
        </div>
      )}

      <Card title="Actions" raised>
        <QuoteActions
          quoteId={id}
          status={status}
          next={isCurrent ? nextStatuses(status) : []}
          canWrite={write && isCurrent}
          version={doc.version.version}
          customerEmail={customer?.email}
          converted={project?.accepted_quote_id === id}
          invoiceId={invoice?.id}
          canInvoice={canInvoice(profile.role)}
          portal={!account ? "none" : account.is_active ? "active" : "suspended"}
        />
      </Card>

      <Table head={["Désignation", "Qté", "PU HT", "Remise", "TVA", "Total HT"]}>
        {doc.items.map((i, idx) => (
          <tr key={idx}>
            <td className="px-4 py-3">{i.label}</td>
            <td className="px-4 py-3">{i.quantity} {i.unit}</td>
            <td className="px-4 py-3">{eur(i.unit_sale_ht)}</td>
            <td className="px-4 py-3">{i.discount_rate ? `${i.discount_rate * 100} %` : "—"}</td>
            <td className="px-4 py-3">{i.vat_rate} %</td>
            <td className="px-4 py-3 font-medium">{eur(i.line_total_ht)}</td>
          </tr>
        ))}
      </Table>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Totaux">
          <dl className="space-y-1 text-sm">
            <Row k="Coût d'achat total HT" v={eur(t.totalCost)} />
            <Row k="Total HT" v={eur(t.totalHt)} bold />
            {t.vatByRate.map((r) => <Row key={r.rate} k={`TVA ${r.rate} % sur ${eur(r.base)}`} v={eur(r.vat)} />)}
            <Row k="Total TTC" v={eur(t.totalTtc)} bold />
            <Row k="Marge brute" v={`${eur(t.marginAmount)} (${(t.markRate * 100).toFixed(1)} % du prix de vente)`} />
          </dl>
        </Card>
        <Card title="Versions">
          <ul className="space-y-1 text-sm">
            {(versions ?? []).map((ver) => (
              <li key={ver.version} className="flex justify-between">
                <Link className="text-solar-dark hover:underline" href={`/quotes/${id}?v=${ver.version}`}>Version {ver.version}{ver.version === doc.quote.current_version ? " (actuelle)" : ""}</Link>
                <span className="text-gray-500">{formatDate(ver.created_at)} · {money((ver.totals as { totalTtc?: number }).totalTtc, (ver.totals as { currency?: string }).currency ?? doc.quote.currency)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card title="Historique">
        {!logs?.length ? <p className="text-sm text-gray-500">Aucun événement.</p> : (
          <ul className="space-y-1 text-sm">
            {logs.map((l) => (
              <li key={l.id} className="flex justify-between gap-2">
                <span>{ACTIONS[l.action] ?? l.action}{l.action === "quote.status_changed" && l.metadata?.to ? ` → ${QUOTE_STATUS_LABELS[l.metadata.to as QuoteStatus] ?? l.metadata.to}` : ""}</span>
                <span className="text-gray-500">{new Date(l.created_at).toLocaleString("fr-FR")}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

const ACTIONS: Record<string, string> = {
  "quote.created": "Devis créé",
  "quote.updated": "Devis modifié",
  "quote.duplicated": "Devis dupliqué",
  "quote.status_changed": "Statut modifié",
  "quote.emailed": "Envoyé par e-mail",
  "quote.converted_to_project": "Transformé en projet",
  "quote.deleted": "Devis supprimé",
  "quote.customer_accepted": "Accepté par le client",
  "quote.customer_rejected": "Refusé par le client",
  "quote.customer_viewed": "Consulté par le client",
};

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return <div className={`flex justify-between gap-2 ${bold ? "font-semibold" : ""}`}><dt>{k}</dt><dd>{v}</dd></div>;
}
