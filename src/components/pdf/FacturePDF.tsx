// Facture PDF — mentions légales obligatoires (art. L441-9 Code de commerce).
// Fond clair (impression) + accents de marque (entête Midnight, total Velocity Mint).

import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import type { FactureContenu, FactureType } from "@/lib/facturation/types";

export interface FactureArtisanInfo {
  raison_sociale: string;
  siret: string;
  adresse_complete?: string | null;
  telephone?: string | null;
  email_pro?: string | null;
  tva_intra?: string | null;
}

export interface FactureClientInfo {
  nom: string;
  adresse?: string | null;
}

export interface FacturePDFProps {
  facture: {
    numero: string;
    type: FactureType;
    contenu: FactureContenu;
    emise_le: string;
    net_a_payer_ttc?: number | null;
    reference_devis?: string | null;
  };
  artisan: FactureArtisanInfo;
  client: FactureClientInfo;
  mentions: string[];
}

const s = StyleSheet.create({
  page: { fontFamily: "Helvetica", fontSize: 9, color: "#1a1a1a", paddingTop: 40, paddingBottom: 60, paddingHorizontal: 40 },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 24 },
  raisonSociale: { fontSize: 14, fontFamily: "Helvetica-Bold", marginBottom: 4 },
  docTitle: { fontSize: 18, fontFamily: "Helvetica-Bold", color: "#0A0F1C" },
  docNum: { fontSize: 10, color: "#64748b", marginTop: 2 },
  typeBadge: { fontSize: 8, fontFamily: "Helvetica-Bold", color: "#0A0F1C", marginTop: 4 },
  muted: { fontSize: 8, color: "#64748b" },
  partiesRow: { flexDirection: "row", gap: 16, marginBottom: 20 },
  partieBox: { flex: 1, padding: 10, backgroundColor: "#f8fafc", borderRadius: 4, borderLeft: "3px solid #e2e8f0" },
  partieTitle: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: "#64748b", textTransform: "uppercase", marginBottom: 4 },
  partieText: { fontSize: 8.5, lineHeight: 1.4 },
  tableHeader: { flexDirection: "row", backgroundColor: "#0A0F1C", paddingVertical: 5, paddingHorizontal: 4, borderRadius: 2, marginBottom: 1 },
  tableRow: { flexDirection: "row", paddingVertical: 4, paddingHorizontal: 4, borderBottom: "0.5px solid #e2e8f0" },
  colDesc: { flex: 4 },
  colQty: { flex: 1, textAlign: "right" },
  colUnit: { flex: 0.8, textAlign: "center" },
  colPU: { flex: 1.2, textAlign: "right" },
  colTVA: { flex: 0.8, textAlign: "right" },
  colTotal: { flex: 1.2, textAlign: "right" },
  thText: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: "#fff" },
  tdText: { fontSize: 8.5 },
  totauxBox: { alignItems: "flex-end", marginTop: 12, marginBottom: 16 },
  totauxRow: { flexDirection: "row", width: 240, justifyContent: "space-between", paddingVertical: 2 },
  totauxLabel: { fontSize: 8.5, color: "#64748b" },
  totauxValue: { fontSize: 8.5, fontFamily: "Helvetica-Bold" },
  totauxTTC: { flexDirection: "row", width: 240, justifyContent: "space-between", paddingVertical: 5, paddingHorizontal: 6, backgroundColor: "#00E5B8", borderRadius: 3, marginTop: 4 },
  totauxTTCLabel: { fontSize: 10, fontFamily: "Helvetica-Bold", color: "#0A0F1C" },
  mentionsBox: { marginTop: 8, padding: 10, backgroundColor: "#f0fdfa", borderRadius: 4, borderLeft: "3px solid #00E5B8" },
  mentionsTitle: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: "#0A0F1C", textTransform: "uppercase", marginBottom: 3 },
  mentionText: { fontSize: 7.5, lineHeight: 1.4, color: "#1e293b", marginBottom: 1 },
  footer: { position: "absolute", bottom: 20, left: 40, right: 40, borderTop: "0.5px solid #cbd5e1", paddingTop: 6 },
  footerText: { fontSize: 7, color: "#94a3b8", lineHeight: 1.5, textAlign: "center" },
});

const TYPE_LABEL: Record<FactureType, string> = {
  acompte: "Facture d'acompte",
  situation: "Facture de situation",
  solde: "Facture de solde",
  avoir: "Avoir",
};

function eur(n: number) {
  return n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}
function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });
}

export function FacturePDF({ facture, artisan, client, mentions }: FacturePDFProps) {
  const { contenu } = facture;
  const estAvoir = facture.type === "avoir";
  const titre = estAvoir ? "AVOIR" : "FACTURE";

  return (
    <Document title={`${titre} ${facture.numero}`} author={artisan.raison_sociale}>
      <Page size="A4" style={s.page}>
        {/* En-tête */}
        <View style={s.header}>
          <View style={{ flex: 1 }}>
            <Text style={s.raisonSociale}>{artisan.raison_sociale}</Text>
            {artisan.adresse_complete ? <Text>{artisan.adresse_complete}</Text> : null}
            {artisan.telephone ? <Text>{artisan.telephone}</Text> : null}
            {artisan.email_pro ? <Text>{artisan.email_pro}</Text> : null}
            <Text style={{ ...s.muted, marginTop: 4 }}>SIRET : {artisan.siret}</Text>
            {artisan.tva_intra ? <Text style={s.muted}>TVA : {artisan.tva_intra}</Text> : null}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.docTitle}>{titre}</Text>
            <Text style={s.docNum}>N° {facture.numero}</Text>
            <Text style={s.typeBadge}>{TYPE_LABEL[facture.type]}</Text>
            <Text style={{ ...s.muted, marginTop: 4 }}>Date : {formatDate(facture.emise_le)}</Text>
            {facture.reference_devis ? (
              <Text style={s.muted}>Réf. devis : {facture.reference_devis}</Text>
            ) : null}
          </View>
        </View>

        {/* Parties */}
        <View style={s.partiesRow}>
          <View style={s.partieBox}>
            <Text style={s.partieTitle}>Émetteur</Text>
            <Text style={s.partieText}>{artisan.raison_sociale}</Text>
            {artisan.adresse_complete ? <Text style={s.partieText}>{artisan.adresse_complete}</Text> : null}
          </View>
          <View style={s.partieBox}>
            <Text style={s.partieTitle}>Client</Text>
            <Text style={s.partieText}>{client.nom}</Text>
            {client.adresse ? <Text style={s.partieText}>{client.adresse}</Text> : null}
          </View>
        </View>

        {/* Lignes */}
        <View style={s.tableHeader}>
          <Text style={{ ...s.thText, ...s.colDesc }}>Désignation</Text>
          <Text style={{ ...s.thText, ...s.colQty }}>Qté</Text>
          <Text style={{ ...s.thText, ...s.colUnit }}>Unité</Text>
          <Text style={{ ...s.thText, ...s.colPU }}>PU HT</Text>
          <Text style={{ ...s.thText, ...s.colTVA }}>TVA</Text>
          <Text style={{ ...s.thText, ...s.colTotal }}>Total HT</Text>
        </View>
        {contenu.lignes.map((l, i) => (
          <View key={i} style={s.tableRow}>
            <Text style={{ ...s.tdText, ...s.colDesc }}>{l.description}</Text>
            <Text style={{ ...s.tdText, ...s.colQty }}>{l.quantite}</Text>
            <Text style={{ ...s.tdText, ...s.colUnit }}>{l.unite}</Text>
            <Text style={{ ...s.tdText, ...s.colPU }}>{eur(l.prix_unitaire_ht)}</Text>
            <Text style={{ ...s.tdText, ...s.colTVA }}>{l.tva}%</Text>
            <Text style={{ ...s.tdText, ...s.colTotal }}>{eur(l.total_ht)}</Text>
          </View>
        ))}

        {/* Totaux */}
        <View style={s.totauxBox}>
          <View style={s.totauxRow}>
            <Text style={s.totauxLabel}>Total HT</Text>
            <Text style={s.totauxValue}>{eur(contenu.total_ht)}</Text>
          </View>
          <View style={s.totauxRow}>
            <Text style={s.totauxLabel}>TVA</Text>
            <Text style={s.totauxValue}>{eur(contenu.total_tva)}</Text>
          </View>
          <View style={s.totauxTTC}>
            <Text style={s.totauxTTCLabel}>Total TTC</Text>
            <Text style={s.totauxTTCLabel}>{eur(contenu.total_ttc)}</Text>
          </View>
          {contenu.acomptes_deduits_ttc && contenu.acomptes_deduits_ttc > 0 ? (
            <>
              <View style={{ ...s.totauxRow, marginTop: 4 }}>
                <Text style={s.totauxLabel}>Acomptes déjà réglés</Text>
                <Text style={s.totauxValue}>− {eur(contenu.acomptes_deduits_ttc)}</Text>
              </View>
              <View style={s.totauxRow}>
                <Text style={{ ...s.totauxLabel, fontFamily: "Helvetica-Bold", color: "#0A0F1C" }}>
                  Net à payer TTC
                </Text>
                <Text style={{ ...s.totauxValue, color: "#0A0F1C" }}>
                  {eur(facture.net_a_payer_ttc ?? contenu.total_ttc)}
                </Text>
              </View>
            </>
          ) : null}
        </View>

        {/* Mentions légales */}
        {mentions.length > 0 ? (
          <View style={s.mentionsBox}>
            <Text style={s.mentionsTitle}>Mentions légales</Text>
            {mentions.map((m, i) => (
              <Text key={i} style={s.mentionText}>
                • {m}
              </Text>
            ))}
          </View>
        ) : null}

        {/* Pied de page */}
        <View style={s.footer} fixed>
          <Text style={s.footerText}>
            {artisan.raison_sociale} — SIRET {artisan.siret}
            {artisan.adresse_complete ? ` — ${artisan.adresse_complete}` : ""}
          </Text>
          <Text style={s.footerText}>Document généré via 1minpro</Text>
        </View>
      </Page>
    </Document>
  );
}
