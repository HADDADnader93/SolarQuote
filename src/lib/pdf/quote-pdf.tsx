import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { QuoteDocument } from "../../server/services/quote-document";
import { CONNECTION_TYPES, CUSTOMER_TYPES, INSTALLATION_TYPES } from "../constants";

export type PdfLogo = { data: Buffer; format: "png" | "jpg" };

// Helvetica ne contient pas les espaces insécables fines utilisées par Intl : on les normalise.
const money = (v: number, currency: string) => new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(v).replace(/[\u202f\u00a0]/g, " ");
const num = (v: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 }).format(v).replace(/[\u202f\u00a0]/g, " ");
const date = (d?: string | null) => (d ? new Intl.DateTimeFormat("fr-FR").format(new Date(d)) : "—");

type Sizing = Record<string, number | string | undefined>;

export function QuotePdf({ doc, logo, template, accent }: { doc: QuoteDocument; logo?: PdfLogo; template: "classic" | "modern" | "minimal"; accent: string }) {
  const s = doc.version.snapshot;
  const org = s.organization ?? {};
  const customer = s.customer ?? {};
  const project = s.project ?? {};
  const d = s.document ?? {};
  const t = doc.version.totals;
  const currency = (t.currency as string | undefined) ?? doc.quote.currency ?? "EUR";
  const m = (v: number) => money(v, currency);
  const z = (project.sizing ?? {}) as Sizing;
  const modern = template === "modern";
  const minimal = template === "minimal";
  const color = minimal ? "#111827" : accent;

  const st = StyleSheet.create({
    page: { padding: 36, paddingBottom: 60, fontSize: 9, fontFamily: "Helvetica", color: "#111827" },
    header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 18, padding: modern ? 14 : 0, backgroundColor: modern ? color : undefined, color: modern ? "#fff" : "#111827" },
    title: { fontSize: 20, fontFamily: "Helvetica-Bold", color: modern ? "#fff" : color },
    h2: { fontSize: 10, fontFamily: "Helvetica-Bold", color, marginBottom: 4, marginTop: 12, textTransform: "uppercase" },
    cols: { flexDirection: "row", gap: 16 },
    box: { flex: 1, padding: 8, borderWidth: minimal ? 0 : 1, borderColor: "#e5e7eb", borderBottomWidth: 1 },
    th: { flexDirection: "row", backgroundColor: minimal ? "#f3f4f6" : color, color: minimal ? "#111827" : "#fff", padding: 5, fontFamily: "Helvetica-Bold" },
    tr: { flexDirection: "row", padding: 5, borderBottomWidth: 1, borderBottomColor: "#e5e7eb" },
    muted: { color: "#6b7280" },
    bold: { fontFamily: "Helvetica-Bold" },
    totals: { marginLeft: "55%", marginTop: 10 },
    totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
    grand: { flexDirection: "row", justifyContent: "space-between", padding: 6, marginTop: 4, backgroundColor: minimal ? "#f3f4f6" : color, color: minimal ? "#111827" : "#fff", fontFamily: "Helvetica-Bold", fontSize: 11 },
    sign: { flexDirection: "row", gap: 16, marginTop: 18 },
    signBox: { flex: 1, height: 80, borderWidth: 1, borderColor: "#9ca3af", padding: 6 },
    footer: { position: "absolute", bottom: 20, left: 36, right: 36, flexDirection: "row", justifyContent: "space-between", fontSize: 7, color: "#6b7280" },
  });

  const col = { label: { flex: 4.2 }, qty: { flex: 0.9, textAlign: "right" as const }, pu: { flex: 1.3, textAlign: "right" as const }, rem: { flex: 0.9, textAlign: "right" as const }, vat: { flex: 0.8, textAlign: "right" as const }, tot: { flex: 1.4, textAlign: "right" as const } };

  const specs: [string, string | undefined][] = [
    ["Puissance photovoltaïque", z.total_kwc ? `${num(Number(z.total_kwc))} kWc` : undefined],
    ["Panneaux", z.panel_count ? `${z.panel_count} × ${z.panel_unit_power_wc ?? "?"} Wc ${[z.panel_brand, z.panel_reference].filter(Boolean).join(" ")}` : undefined],
    ["Onduleurs", z.inverter_count ? `${z.inverter_count} × ${z.inverter_power_kw ?? "?"} kW ${z.inverter_type ?? ""}` : (z.inverter_type as string | undefined)],
    ["Stockage", [z.battery_description, z.storage_power_kw ? `${z.storage_power_kw} kW` : ""].filter(Boolean).join(" · ") || undefined],
    ["Toiture / terrain", z.roof_type as string | undefined],
    ["Orientation / inclinaison", [z.orientation, z.tilt_deg != null ? `${z.tilt_deg}°` : ""].filter(Boolean).join(" · ") || undefined],
    ["Raccordement", CONNECTION_TYPES[project.connection_type as keyof typeof CONNECTION_TYPES]],
  ];

  return (
    <Document title={`Devis ${doc.quote.reference}`} author={org.name}>
      <Page size="A4" style={st.page}>
        <View style={st.header}>
          <View style={{ maxWidth: "55%" }}>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image */}
            {logo && <Image src={{ data: logo.data, format: logo.format }} style={{ height: 44, objectFit: "contain", marginBottom: 6, alignSelf: "flex-start" }} />}
            <Text style={st.bold}>{org.name}</Text>
            <Text>{[org.address, [org.postal_code, org.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")}</Text>
            <Text>{[org.phone, org.email].filter(Boolean).join(" · ")}</Text>
            <Text>{[org.siret && `SIRET ${org.siret}`, org.vat_number && `TVA ${org.vat_number}`].filter(Boolean).join(" · ")}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={st.title}>DEVIS</Text>
            <Text style={st.bold}>{doc.quote.reference}{doc.version.version > 1 ? ` — v${doc.version.version}` : ""}</Text>
            <Text>Date : {date(doc.version.created_at)}</Text>
            <Text>Valable jusqu&apos;au : {date(doc.quote.valid_until)}</Text>
          </View>
        </View>

        <View style={st.cols}>
          <View style={st.box}>
            <Text style={st.h2}>Client</Text>
            <Text style={st.bold}>{customer.name}</Text>
            <Text style={st.muted}>{CUSTOMER_TYPES[customer.type as keyof typeof CUSTOMER_TYPES]}</Text>
            <Text>{[customer.address, [customer.postal_code, customer.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")}</Text>
            <Text>{[customer.phone, customer.email].filter(Boolean).join(" · ")}</Text>
            {customer.siret && <Text>SIRET {customer.siret}</Text>}
          </View>
          <View style={st.box}>
            <Text style={st.h2}>Projet</Text>
            <Text style={st.bold}>{project.name}</Text>
            <Text style={st.muted}>{INSTALLATION_TYPES[project.installation_type as keyof typeof INSTALLATION_TYPES]}</Text>
            {project.site_address && <Text>Chantier : {project.site_address}</Text>}
          </View>
        </View>

        {d.pdf_intro_text && <Text style={{ marginTop: 10 }}>{d.pdf_intro_text}</Text>}
        {project.description && (
          <>
            <Text style={st.h2}>Description du projet</Text>
            <Text>{project.description}</Text>
          </>
        )}

        {specs.some(([, v]) => v) && (
          <>
            <Text style={st.h2}>Caractéristiques techniques</Text>
            {specs.filter(([, v]) => v).map(([k, v]) => (
              <View key={k} style={{ flexDirection: "row", paddingVertical: 1.5 }}>
                <Text style={[st.muted, { width: 130 }]}>{k}</Text>
                <Text style={{ flex: 1 }}>{v}</Text>
              </View>
            ))}
          </>
        )}

        <Text style={st.h2}>Détail des équipements et prestations</Text>
        <View style={st.th} fixed>
          <Text style={col.label}>Désignation</Text>
          <Text style={col.qty}>Qté</Text>
          <Text style={col.pu}>PU HT</Text>
          <Text style={col.rem}>Remise</Text>
          <Text style={col.vat}>TVA</Text>
          <Text style={col.tot}>Total HT</Text>
        </View>
        {doc.items.map((i, idx) => (
          <View key={idx} style={st.tr} wrap={false}>
            <Text style={col.label}>{i.label}</Text>
            <Text style={col.qty}>{num(i.quantity)} {i.unit}</Text>
            <Text style={col.pu}>{m(i.unit_sale_ht)}</Text>
            <Text style={col.rem}>{i.discount_rate ? `${num(i.discount_rate * 100)} %` : "—"}</Text>
            <Text style={col.vat}>{num(i.vat_rate)} %</Text>
            <Text style={col.tot}>{m(i.line_total_ht)}</Text>
          </View>
        ))}

        <View style={st.totals} wrap={false}>
          {t.totalDiscount > 0 && (
            <>
              <View style={st.totalRow}><Text>Total avant remises</Text><Text>{m(t.totalBeforeDiscount)}</Text></View>
              <View style={st.totalRow}><Text>Remises</Text><Text>− {m(t.totalDiscount)}</Text></View>
            </>
          )}
          <View style={st.totalRow}><Text style={st.bold}>Total HT</Text><Text style={st.bold}>{m(t.totalHt)}</Text></View>
          {t.vatByRate.map((v) => (
            <View key={v.rate} style={st.totalRow}><Text>TVA {num(v.rate)} % sur {m(v.base)}</Text><Text>{m(v.vat)}</Text></View>
          ))}
          <View style={st.grand}><Text>Total TTC</Text><Text>{m(t.totalTtc)}</Text></View>
        </View>

        {(d.payment_terms || d.delay_text || d.bank_details) && (
          <>
            <Text style={st.h2}>Conditions</Text>
            {d.payment_terms && <Text>Paiement : {d.payment_terms}</Text>}
            {d.delay_text && <Text>Délais estimatifs : {d.delay_text}</Text>}
            {d.bank_details && <Text>Coordonnées bancaires : {d.bank_details}</Text>}
          </>
        )}
        {d.terms_and_conditions && (
          <>
            <Text style={st.h2}>Conditions générales</Text>
            <Text style={{ fontSize: 7.5 }}>{d.terms_and_conditions}</Text>
          </>
        )}

        <View style={st.sign} wrap={false}>
          <View style={st.signBox}><Text style={st.muted}>Bon pour accord — date et signature du client</Text></View>
          <View style={st.signBox}><Text style={st.muted}>{org.name} — cachet et signature</Text></View>
        </View>

        <View style={st.footer} fixed>
          <Text>{d.pdf_footer_text ?? `${org.name ?? ""} — ${doc.quote.reference}`}</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber}/${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
