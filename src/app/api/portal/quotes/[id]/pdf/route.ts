import { requirePortal } from "@/lib/auth/portal";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadQuoteDocument } from "@/server/services/quote-document";
import { renderQuotePdf } from "@/server/services/quote-pdf";
import { portalQuote } from "@/server/queries/portal";

export async function GET(_: Request, ctx: RouteContext<"/api/portal/quotes/[id]/pdf">) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });

  const { supabase } = await requirePortal();
  // La fonction SQL ne renvoie que les devis envoyés de ce client : elle sert de contrôle d'accès.
  const visible = await portalQuote(supabase, id);
  if (!visible) return new Response("Not found", { status: 404 });

  const admin = createAdminClient();
  const doc = await loadQuoteDocument(admin, id);
  if (!doc) return new Response("Not found", { status: 404 });
  const pdf = await renderQuotePdf(admin, doc);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${doc.quote.reference}-v${doc.version.version}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
