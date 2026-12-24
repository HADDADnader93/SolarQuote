import "server-only";
import { renderToBuffer } from "@react-pdf/renderer";
import type { SupabaseClient } from "@supabase/supabase-js";
import { QuotePdf, type PdfLogo } from "@/lib/pdf/quote-pdf";
import { hasFeature } from "@/lib/billing/plans";
import { getSubscription } from "./org-context";
import type { QuoteDocument } from "./quote-document";

const DEFAULT_ACCENT = "#16a34a";

export async function renderQuotePdf(supabase: SupabaseClient, doc: QuoteDocument): Promise<Buffer> {
  // Le gabarit personnalisé est optionnel : une erreur de lecture d'abonnement ne doit pas bloquer le PDF.
  const sub = await getSubscription(doc.quote.organization_id).catch(() => null);
  const custom = sub ? hasFeature(sub.plan, "custom_pdf_templates") : false;
  const d = doc.version.snapshot.document ?? {};
  const template = custom ? (d.pdf_template ?? "classic") : "classic";
  const accent = custom ? (d.pdf_accent_color ?? DEFAULT_ACCENT) : DEFAULT_ACCENT;

  let logo: PdfLogo | undefined;
  const path: string | null = doc.version.snapshot.organization?.logo_path ?? null;
  if (path) {
    const { data } = await supabase.storage.from("logos").download(path).catch(() => ({ data: null }));
    if (data) logo = { data: Buffer.from(await data.arrayBuffer()), format: path.endsWith(".png") ? "png" : "jpg" };
  }
  return renderToBuffer(<QuotePdf doc={doc} logo={logo} template={template} accent={accent} />);
}
