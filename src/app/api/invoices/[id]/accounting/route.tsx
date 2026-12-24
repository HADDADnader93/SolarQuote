import { renderToBuffer } from "@react-pdf/renderer";
import { AccountingPdf } from "@/lib/pdf/accounting-pdf";
import { createClient } from "@/lib/supabase/server";
import { loadAccounting } from "@/server/services/invoice-accounting";

export async function GET(_: Request, ctx: RouteContext<"/api/invoices/[id]/accounting">) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new Response("Unauthorized", { status: 401 });

  const { data: invoice } = await supabase.from("invoices").select("reference, quote_id, quote_version, currency, organization_id, snapshot").eq("id", id).maybeSingle();
  if (!invoice) return new Response("Not found", { status: 404 });
  const { data: role } = await supabase.rpc("has_role", { org: invoice.organization_id, roles: ["admin", "accountant"] });
  if (!role) return new Response("Forbidden", { status: 403 });

  const acc = await loadAccounting(supabase, invoice.quote_id, invoice.quote_version);
  if (!acc) return new Response("Not found", { status: 404 });
  try {
    const pdf = await renderToBuffer(
      <AccountingPdf reference={invoice.reference} quoteReference={invoice.snapshot?.quote_reference} customer={invoice.snapshot?.customer?.name} currency={invoice.currency} acc={acc} />,
    );
    return new Response(new Uint8Array(pdf), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${invoice.reference}-comptable.pdf"`, "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    console.error("Accounting PDF failed", e);
    return new Response("Génération du PDF impossible.", { status: 500 });
  }
}
