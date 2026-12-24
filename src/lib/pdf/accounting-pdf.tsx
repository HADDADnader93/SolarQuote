import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { Accounting } from "../../server/services/invoice-accounting";

const fix = (s: string) => s.replace(/[\u202f\u00a0]/g, " ");
const money = (v: number, c: string) => fix(new Intl.NumberFormat("fr-FR", { style: "currency", currency: c }).format(v));
const num = (v: number) => fix(new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(v));

const st = StyleSheet.create({
  page: { padding: 36, fontSize: 9, fontFamily: "Helvetica", color: "#111827" },
  h1: { fontSize: 16, fontFamily: "Helvetica-Bold", color: "#16a34a", marginBottom: 2 },
  h2: { fontSize: 10, fontFamily: "Helvetica-Bold", color: "#16a34a", marginTop: 14, marginBottom: 4, textTransform: "uppercase" },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3, borderBottomWidth: 1, borderBottomColor: "#e5e7eb" },
  bold: { fontFamily: "Helvetica-Bold" },
  muted: { color: "#6b7280" },
});

export function AccountingPdf({ reference, quoteReference, customer, currency, acc }: { reference: string; quoteReference?: string; customer?: string; currency: string; acc: Accounting }) {
  const m = (v: number) => money(v, currency);
  return (
    <Document title={`Fiche comptable ${reference}`}>
      <Page size="A4" style={st.page}>
        <Text style={st.h1}>Fiche comptable — facture {reference}</Text>
        <Text style={st.muted}>{[customer, quoteReference && `Devis ${quoteReference}`].filter(Boolean).join(" · ")} — document interne, ne pas transmettre au client</Text>

        <Text style={st.h2}>Achats / coûts par catégorie</Text>
        {acc.costs.map((c) => <View key={c.label} style={st.row}><Text>{c.label}</Text><Text>{m(c.amount)}</Text></View>)}
        <View style={st.row}><Text style={st.bold}>Total achats / coûts</Text><Text style={st.bold}>{m(acc.totalCost)}</Text></View>

        <Text style={st.h2}>Vente et marge</Text>
        <View style={st.row}><Text>Total vente HT</Text><Text>{m(acc.totalHt)}</Text></View>
        <View style={st.row}><Text style={st.bold}>Marge HT</Text><Text style={st.bold}>{m(acc.margin)}{acc.marginRate != null ? ` (${num(acc.marginRate)} % du HT)` : ""}</Text></View>

        <Text style={st.h2}>TVA collectée</Text>
        {acc.vatByRate.map((v) => <View key={v.rate} style={st.row}><Text>TVA {num(v.rate)} % sur {m(v.base)}</Text><Text>{m(v.vat)}</Text></View>)}
        <View style={st.row}><Text style={st.bold}>Total TVA</Text><Text style={st.bold}>{m(acc.totalVat)}</Text></View>
        <View style={st.row}><Text style={st.bold}>Total TTC</Text><Text style={st.bold}>{m(acc.totalTtc)}</Text></View>
      </Page>
    </Document>
  );
}
