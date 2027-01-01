import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { canInvoice } from "@/lib/auth/roles";
import { formatDate, money } from "@/lib/constants";
import { lineVat, paymentSummary, type InvoiceLine, type InvoiceStatus } from "@/lib/invoice/summary";
import { loadAccounting } from "@/server/services/invoice-accounting";
import { ghostCls } from "@/components/ui/primitives";
import { InvoiceActions, InvoiceForm } from "@/components/forms/invoice-forms";
import { Card, Dl, Loading, PageHeader, Table } from "@/components/ui/layout-bits";
import { InvoiceBadge } from "@/components/ui/status-badge";

export default function InvoicePage(props: PageProps<"/invoices/[id]">) {
  return (
    <Loading>
      <Content params={props.params} />
    </Loading>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireSession();
  const { data: inv } = await supabase.from("invoices").select("*, customers(id, name), quotes(id, reference)").eq("id", id).maybeSingle();
  if (!inv) notFound();

  const status = inv.status as InvoiceStatus;
  const m = (v: number) => money(v, inv.currency);
  const lines = (inv.snapshot?.lines ?? []) as InvoiceLine[];
  const pay = paymentSummary({ total_ttc: Number(inv.total_ttc), stamp_duty: Number(inv.stamp_duty), advance_rate: Number(inv.advance_rate), financing_amount: Number(inv.financing_amount) });
  const customer = inv.customers as { id: string; name: string } | null;
  const quote = inv.quotes as { id: string; reference: string } | null;
  const write = canInvoice(profile.role);
  const acc = profile.role === "admin" || profile.role === "accountant" ? await loadAccounting(supabase, inv.quote_id, inv.quote_version) : null;

  return (
    <div className="space-y-4">
      <PageHeader title={`Facture ${inv.reference}`} subtitle={inv.snapshot?.power_kwc ? `Installation de ${inv.snapshot.power_kwc} kWc` : undefined} />
      <Card>
        <Dl
          items={[
            ["Statut", <InvoiceBadge key="s" status={status} />],
            ["Client", customer ? <Link key="c" className="text-solar-dark hover:underline" href={`/customers/${customer.id}`}>{customer.name}</Link> : "—"],
            ["Devis d'origine", quote ? <Link key="q" className="text-solar-dark hover:underline" href={`/quotes/${quote.id}`}>{quote.reference}</Link> : "—"],
            ["Date", formatDate(inv.issue_date)],
          ]}
        />
      </Card>
      <Card title="Actions" raised><InvoiceActions id={id} status={status} /></Card>

      <Table head={["Désignation", "Qté", "PU HT", "TVA", "MT TVA", "PT HT"]}>
        {lines.map((l, i) => (
          <tr key={i}>
            <td className="px-4 py-3">{l.label}</td>
            <td className="px-4 py-3">{l.quantity}</td>
            <td className="px-4 py-3">{m(l.unit_sale_ht)}</td>
            <td className="px-4 py-3">{l.vat_rate} %</td>
            <td className="px-4 py-3">{m(lineVat(l))}</td>
            <td className="px-4 py-3">{m(l.line_total_ht)}</td>
          </tr>
        ))}
      </Table>

      <Card>
        <dl className="ml-auto max-w-sm space-y-1.5 text-sm">
          <Row k="Total HT" v={m(Number(inv.total_ht))} />
          <Row k="Total TVA" v={m(Number(inv.total_vat))} />
          {Number(inv.stamp_duty) > 0 && <Row k="Droit de timbre" v={m(Number(inv.stamp_duty))} />}
          {Number(inv.financing_amount) > 0 && <Row k={`Financement ${inv.financing_label ?? ""}`} v={m(Number(inv.financing_amount))} />}
          {Number(inv.advance_rate) > 0 && <Row k={`Avance ${inv.advance_rate} %`} v={m(pay.advance)} />}
          {Number(inv.advance_rate) > 0 && <Row k="Reste après avance" v={m(pay.remaining)} />}
          <div className="flex justify-between border-t border-line pt-2 text-base font-semibold"><dt>Net à payer</dt><dd>{m(pay.net)}</dd></div>
        </dl>
      </Card>

      {acc && (
        <Card title="Synthèse comptable (interne)">
          <Dl
            items={[
              ["Total achats / coûts", m(acc.totalCost)],
              ["Total vente HT", m(acc.totalHt)],
              ["Marge HT", `${m(acc.margin)}${acc.marginRate != null ? ` (${acc.marginRate.toFixed(1)} %)` : ""}`],
              ["TVA collectée", m(acc.totalVat)],
            ]}
          />
          <a className={`${ghostCls} mt-4`} href={`/api/invoices/${id}/accounting`}>Télécharger la fiche comptable (PDF)</a>
        </Card>
      )}

      {write && status === "draft" ? (
        <Card title="Informations de la facture">
          <InvoiceForm id={id} currency={inv.currency} invoice={{ ...inv, stamp_duty: Number(inv.stamp_duty), advance_rate: Number(inv.advance_rate), financing_amount: Number(inv.financing_amount) }} />
        </Card>
      ) : (
        <Card title="Conditions">
          <Dl items={[["Délais de livraison", inv.delivery_text], ["Validité de l'offre", inv.validity_text], ["Conditions", inv.conditions_text]]} />
        </Card>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between"><dt className="text-slate-500">{k}</dt><dd className="font-medium">{v}</dd></div>;
}
