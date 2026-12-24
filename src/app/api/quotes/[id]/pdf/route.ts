import { createClient } from "@/lib/supabase/server";
import { loadQuoteDocument } from "@/server/services/quote-document";
import { renderQuotePdf } from "@/server/services/quote-pdf";

export async function GET(request: Request, ctx: RouteContext<"/api/quotes/[id]/pdf">) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return new Response("Unauthorized", { status: 401 });

  const v = new URL(request.url).searchParams.get("v");
  const versionNumber = v && /^\d+$/.test(v) ? Number(v) : undefined;
  // La RLS limite l'accès aux devis de l'entreprise de l'utilisateur.
  const doc = await loadQuoteDocument(supabase, id, versionNumber);
  if (!doc) return new Response("Not found", { status: 404 });

  let pdf: Buffer;
  try {
    pdf = await renderQuotePdf(supabase, doc);
  } catch (e) {
    console.error("PDF generation failed", e);
    return new Response(`Génération du PDF impossible : ${e instanceof Error ? e.message : "erreur inconnue"}`, { status: 500 });
  }
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${doc.quote.reference}-v${doc.version.version}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
