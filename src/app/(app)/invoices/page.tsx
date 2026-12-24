import Link from "next/link";
import { requireSession } from "@/lib/auth/session";
import { formatDate, money } from "@/lib/constants";
import { Empty, Loading, PageHeader, Table } from "@/components/ui/layout-bits";
import { InvoiceBadge } from "@/components/ui/status-badge";
import { count, Donut } from "@/components/ui/stats";
import { INVOICE_STATUS_LABELS } from "@/lib/invoice/summary";

export default function InvoicesPage() {
  return (
    <Loading>
      <Content />
    </Loading>
  );
}

async function Content() {
  const { supabase } = await requireSession();
  const { data, error } = await supabase
    .from("invoices")
    .select("id, reference, status, issue_date, currency, total_ttc, stamp_duty, customers(name), quotes(reference)")
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-6">
      <PageHeader title="Factures" subtitle="Générées à partir des devis acceptés" />
      {!!data?.length && (
        <div className="max-w-2xl"><Donut title="Factures par statut" centerLabel="factures" data={count(data, (i) => i.status, INVOICE_STATUS_LABELS)} /></div>
      )}
      {error ? (
        <p role="alert" className="text-sm text-red-700">Chargement impossible. La migration 0009_invoices.sql est-elle appliquée ?</p>
      ) : !data?.length ? (
        <Empty>Aucune facture. Ouvrez un devis accepté et cliquez sur « Générer la facture ».</Empty>
      ) : (
        <Table head={["Référence", "Client", "Devis", "Statut", "Net à payer", "Date"]}>
          {data.map((i) => (
            <tr key={i.id}>
              <td className="px-4 py-3 font-medium"><Link className="text-solar-dark hover:underline" href={`/invoices/${i.id}`}>{i.reference}</Link></td>
              <td className="px-4 py-3">{(i.customers as unknown as { name: string } | null)?.name ?? "—"}</td>
              <td className="px-4 py-3">{(i.quotes as unknown as { reference: string } | null)?.reference ?? "—"}</td>
              <td className="px-4 py-3"><InvoiceBadge status={i.status} /></td>
              <td className="px-4 py-3">{money(Number(i.total_ttc) + Number(i.stamp_duty), i.currency)}</td>
              <td className="px-4 py-3">{formatDate(i.issue_date)}</td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
