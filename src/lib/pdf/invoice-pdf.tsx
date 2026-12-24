import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { lineVat, paymentSummary, type InvoiceLine } from "../invoice/summary";
import type { PdfLogo } from "./quote-pdf";

export type InvoiceRecord = {
  reference: string;
  status: string;
  issue_date: string;
  currency: string;
  snapshot: {
    organization?: Record<string, string | null | undefined>;
    customer?: Record<string, string | null | undefined>;
    project?: { name?: string; site_address?: string | null };
    quote_reference?: string;
    power_kwc?: number | string | null;
    specs?: { label: string; value: string }[];
    lines?: InvoiceLine[];
  };
  total_ht: number;
  total_vat: number;
  total_ttc: number;
  stamp_duty: number;
  advance_rate: number;
  financing_label: string | null;
  financing_amount: number;
  bank_for: string | null;
  delivery_text: string | null;
  validity_text: string | null;
  conditions_text: string | null;
};

// Helvetica ne contient pas les espaces insécables fines utilisées par Intl : on les normalise.
const fix = (s: string) => s.replace(/[\u202f\u00a0]/g, " ");
const money = (v: number, currency: string) => fix(new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(v));
const num = (v: number) => fix(new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 }).format(v));
const date = (d: string) => new Intl.DateTimeFormat("fr-FR").format(new Date(d));

const color = "#16a34a";
const st = StyleSheet.create({
  page: { padding: 36, paddingBottom: 60, fontSize: 9, fontFamily: "Helvetica", color: "#111827" },
  row: { flexDirection: "row" },
  bold: { fontFamily: "Helvetica-Bold" },
  muted: { color: "#6b7280" },
  h2: { fontSize: 10, fontFamily: "Helvetica-Bold", color, marginBottom: 4, textTransform: "uppercase" },
  box: { flex: 1, padding: 8, borderWidth: 1, borderColor: "#e5e7eb" },
  th: { flexDirection: "row", backgroundColor: color, color: "#fff", padding: 5, fontFamily: "Helvetica-Bold" },
  tr: { flexDirection: "row", padding: 5, borderBottomWidth: 1, borderBottomColor: "#e5e7eb" },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  grand: { flexDirection: "row", justifyContent: "space-between", padding: 6, marginTop: 4, backgroundColor: color, color: "#fff", fontFamily: "Helvetica-Bold" },
  cond: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#e5e7eb", paddingVertical: 4 },
});
const col = {
  label: { flex: 4.4 },
  qty: { flex: 0.8, textAlign: "right" as const },
  pu: { flex: 1.3, textAlign: "right" as const },
  vat: { flex: 0.8, textAlign: "right" as const },
  mt: { flex: 1.3, textAlign: "right" as const },
  pt: { flex: 1.4, textAlign: "right" as const },
};

export function InvoicePdf({ invoice, logo }: { invoice: InvoiceRecord; logo?: PdfLogo }) {
  const s = invoice.snapshot;
  const org = s.organization ?? {};
  const customer = s.customer ?? {};
  const lines = s.lines ?? [];
  const m = (v: number) => money(v, invoice.currency);
  const pay = paymentSummary(invoice);
  const addr = (o: Record<string, string | null | undefined>) => [o.address, [o.postal_code, o.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const conditions = [
    ["Délais de livraison", invoice.delivery_text],
    ["Validité de l'offre", invoice.validity_text],
    ["Conditions", invoice.conditions_text],
  ].filter((c): c is [string, string] => !!c[1]);

  return (
    <Document title={`Facture ${invoice.reference}`} author={org.name ?? undefined}>
      <Page size="A4" style={st.page}>
        <View style={[st.row, { justifyContent: "space-between", marginBottom: 14 }]}>
          <View style={{ maxWidth: "55%" }}>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image */}
            {logo && <Image src={{ data: logo.data, format: logo.format }} style={{ height: 44, objectFit: "contain", marginBottom: 6, alignSelf: "flex-start" }} />}
            <Text style={st.bold}>{org.name}</Text>
            <Text>{addr(org)}</Text>
            <Text>{[org.phone, org.email].filter(Boolean).join(" · ")}</Text>
            <Text>{[org.siret && `SIRET ${org.siret}`, org.vat_number && `TVA ${org.vat_number}`].filter(Boolean).join(" · ")}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ fontSize: 20, fontFamily: "Helvetica-Bold", color }}>FACTURE</Text>
            <Text style={st.bold}>N° {invoice.reference}</Text>
            <Text>Date : {date(invoice.issue_date)}</Text>
            {s.quote_reference && <Text style={st.muted}>Devis {s.quote_reference}</Text>}
          </View>
        </View>

        {s.power_kwc ? <Text style={[st.bold, { fontSize: 11, marginBottom: 8 }]}>DE PUISSANCE {num(Number(s.power_kwc))} kWc</Text> : null}

        <View style={[st.row, { gap: 14 }]}>
          <View style={st.box}>
            <Text style={st.h2}>{invoice.bank_for ? `${invoice.bank_for} pour le compte de :` : "Client"}</Text>
            <Text style={st.bold}>{customer.name}</Text>
            {customer.reference && <Text>Référence : {customer.reference}</Text>}
            <Text>{addr(customer)}</Text>
            <Text>{[customer.phone, customer.email].filter(Boolean).join(" · ")}</Text>
            {s.project?.site_address && <Text>Chantier : {s.project.site_address}</Text>}
          </View>
          {!!s.specs?.length && (
            <View style={st.box}>
              <Text style={st.h2}>Spécifications</Text>
              {s.specs.map((x) => (
                <View key={x.label} style={[st.row, { paddingVertical: 1.5 }]}>
                  <Text style={[st.muted, { width: 100 }]}>{x.label}</Text>
                  <Text style={{ flex: 1 }}>{x.value}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        <View style={{ marginTop: 14 }}>
          <View style={st.th}>
            <Text style={col.label}>DÉSIGNATION</Text>
            <Text style={col.qty}>QTÉ</Text>
            <Text style={col.pu}>PU HT</Text>
            <Text style={col.vat}>TVA</Text>
            <Text style={col.mt}>MT TVA</Text>
            <Text style={col.pt}>PT HT</Text>
          </View>
          {lines.map((l, i) => (
            <View key={i} style={st.tr} wrap={false}>
              <Text style={col.label}>{l.label}</Text>
              <Text style={col.qty}>{num(l.quantity)}</Text>
              <Text style={col.pu}>{m(l.unit_sale_ht)}</Text>
              <Text style={col.vat}>{num(l.vat_rate)} %</Text>
              <Text style={col.mt}>{m(lineVat(l))}</Text>
              <Text style={col.pt}>{m(l.line_total_ht)}</Text>
            </View>
          ))}
        </View>

        <View style={[st.row, { marginTop: 12, gap: 20 }]} wrap={false}>
          <View style={{ flex: 1 }}>
            {invoice.advance_rate > 0 && (
              <>
                <View style={st.totalRow}><Text>{num(invoice.advance_rate)} % Avance</Text><Text>{m(pay.advance)}</Text></View>
                <View style={st.totalRow}><Text>Reste à payer</Text><Text>{m(pay.remaining)}</Text></View>
              </>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <View style={st.totalRow}><Text style={st.bold}>TOTAL HT</Text><Text style={st.bold}>{m(invoice.total_ht)}</Text></View>
            <View style={st.totalRow}><Text>TOTAL TVA</Text><Text>{m(invoice.total_vat)}</Text></View>
            {invoice.stamp_duty > 0 && <View style={st.totalRow}><Text>DROIT DE TIMBRE</Text><Text>{m(invoice.stamp_duty)}</Text></View>}
            {invoice.financing_amount > 0 && (
              <View style={st.totalRow}><Text>FINANCEMENT {invoice.financing_label ?? ""} :</Text><Text>{m(invoice.financing_amount)}</Text></View>
            )}
            <View style={st.grand}><Text>NET À PAYER</Text><Text>{m(pay.net)}</Text></View>
          </View>
        </View>

        {conditions.length > 0 && (
          <View style={{ marginTop: 18 }}>
            <Text style={st.h2}>Conditions de l&apos;offre</Text>
            {conditions.map(([k, v]) => (
              <View key={k} style={st.cond} wrap={false}>
                <Text style={[st.bold, { width: 110 }]}>{k}</Text>
                <Text style={{ flex: 1, fontSize: 8 }}>{v}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={{ position: "absolute", bottom: 20, left: 36, right: 36, flexDirection: "row", justifyContent: "space-between", fontSize: 7, color: "#6b7280" }} fixed>
          <Text>{org.name ?? ""} — {invoice.reference}</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber}/${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
