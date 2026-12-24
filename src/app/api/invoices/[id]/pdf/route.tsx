import { renderToBuffer } from "@react-pdf/renderer";
import { InvoicePdf, type InvoiceRecord } from "@/lib/pdf/invoice-pdf";
import type { PdfLogo } from "@/lib/pdf/quote-pdf";
import { createClient } from "@/lib/supabase/server";

export async function GET(_: Request, ctx: RouteContext<"/api/invoices/[id]/pdf">) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new Response("Unauthorized", { status: 401 });

  // La RLS limite l'accès aux factures de l'entreprise de l'utilisateur.
  const { data: invoice } = await supabase.from("invoices").select("*").eq("id", id).maybeSingle();
  if (!invoice) return new Response("Not found", { status: 404 });

  try {
    let logo: PdfLogo | undefined;
    const path: string | null = invoice.snapshot?.organization?.logo_path ?? null;
    if (path) {
      const { data } = await supabase.storage.from("logos").download(path).catch(() => ({ data: null }));
      if (data) logo = { data: Buffer.from(await data.arrayBuffer()), format: path.endsWith(".png") ? "png" : "jpg" };
    }
    const record: InvoiceRecord = {
      ...invoice,
      total_ht: Number(invoice.total_ht), total_vat: Number(invoice.total_vat), total_ttc: Number(invoice.total_ttc),
      stamp_duty: Number(invoice.stamp_duty), advance_rate: Number(invoice.advance_rate), financing_amount: Number(invoice.financing_amount),
    };
    const pdf = await renderToBuffer(<InvoicePdf invoice={record} logo={logo} />);
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${invoice.reference}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    console.error("Invoice PDF failed", e);
    return new Response(`Génération du PDF impossible : ${e instanceof Error ? e.message : "erreur inconnue"}`, { status: 500 });
  }
}
