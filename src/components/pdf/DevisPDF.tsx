// Template PDF juridiquement conforme — mentions obligatoires selon L441-3 Code de Commerce
// et article 1792 Code Civil (garantie décennale)

import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Font,
} from "@react-pdf/renderer";
import type { DevisContenu } from "@/types/devis";

// ── Types ──────────────────────────────────────────────────────────────────────
export interface ArtisanInfo {
  raison_sociale: string;
  siret: string;
  adresse_complete?: string | null;
  telephone?: string | null;
  email_pro?: string | null;
  tva_intra?: string | null;
  assurance_decennale?: { assureur?: string; numero_contrat?: string } | null;
  certifications?: Array<{ nom: string }> | null;
  mediateur_nom?: string | null;
  mediateur_url?: string | null;
  acompte_pct?: number | null;
  delai_paiement_jours?: number | null;
}

export interface ClientInfo {
  nom: string;
  email?: string | null;
  telephone?: string | null;
  adresse?: string | null;
}

export interface DevisPDFProps {
  devis: {
    numero: string;
    contenu: DevisContenu;
    created_at: string;
  };
  artisan: ArtisanInfo;
  client: ClientInfo;
}

// ── Styles ────────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  page: { fontFamily: "Helvetica", fontSize: 9, color: "#1a1a1a", paddingTop: 40, paddingBottom: 60, paddingHorizontal: 40 },
  // Header
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 24 },
  artisanBlock: { flex: 1 },
  devisBlock: { alignItems: "flex-end" },
  raisonSociale: { fontSize: 14, fontFamily: "Helvetica-Bold", marginBottom: 4 },
  devisTitle: { fontSize: 18, fontFamily: "Helvetica-Bold", color: "#1d4ed8" },
  devisNum: { fontSize: 10, color: "#64748b", marginTop: 2 },
  // Parties
  partiesRow: { flexDirection: "row", gap: 16, marginBottom: 20 },
  partieBox: { flex: 1, padding: 10, backgroundColor: "#f8fafc", borderRadius: 4, borderLeft: "3px solid #e2e8f0" },
  partieTitle: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: "#64748b", textTransform: "uppercase", marginBottom: 4 },
  partieText: { fontSize: 8.5, lineHeight: 1.4 },
  // Tableau lignes
  tableHeader: { flexDirection: "row", backgroundColor: "#1e293b", color: "#fff", paddingVertical: 5, paddingHorizontal: 4, borderRadius: 2, marginBottom: 1 },
  tableRow: { flexDirection: "row", paddingVertical: 4, paddingHorizontal: 4, borderBottom: "0.5px solid #e2e8f0" },
  tableRowAlt: { backgroundColor: "#f8fafc" },
  colDesc: { flex: 4 },
  colQty: { flex: 1, textAlign: "right" },
  colUnit: { flex: 0.8, textAlign: "center" },
  colPU: { flex: 1.2, textAlign: "right" },
  colTVA: { flex: 0.8, textAlign: "right" },
  colTotal: { flex: 1.2, textAlign: "right" },
  thText: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: "#fff" },
  tdText: { fontSize: 8.5 },
  // Totaux
  totauxBox: { alignItems: "flex-end", marginTop: 12, marginBottom: 16 },
  totauxRow: { flexDirection: "row", width: 220, justifyContent: "space-between", paddingVertical: 2 },
  totauxLabel: { fontSize: 8.5, color: "#64748b" },
  totauxValue: { fontSize: 8.5, fontFamily: "Helvetica-Bold" },
  totauxTTC: { flexDirection: "row", width: 220, justifyContent: "space-between", paddingVertical: 5, paddingHorizontal: 6, backgroundColor: "#1e293b", borderRadius: 3, marginTop: 4 },
  totauxTTCLabel: { fontSize: 10, fontFamily: "Helvetica-Bold", color: "#fff" },
  totauxTTCValue: { fontSize: 10, fontFamily: "Helvetica-Bold", color: "#fff" },
  // Conditions & validité
  conditionsBox: { marginBottom: 14, padding: 10, backgroundColor: "#f0f9ff", borderRadius: 4, borderLeft: "3px solid #0ea5e9" },
  conditionsTitle: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: "#0369a1", textTransform: "uppercase", marginBottom: 3 },
  conditionsText: { fontSize: 8, lineHeight: 1.4, color: "#1e3a5f" },
  // Signatures
  signaturesRow: { flexDirection: "row", gap: 16, marginBottom: 16 },
  signatureBox: { flex: 1, height: 60, borderTop: "1px solid #94a3b8", paddingTop: 6 },
  signatureLabel: { fontSize: 7.5, color: "#64748b" },
  // Footer légal
  footer: { position: "absolute", bottom: 20, left: 40, right: 40, borderTop: "0.5px solid #cbd5e1", paddingTop: 6 },
  footerText: { fontSize: 7, color: "#94a3b8", lineHeight: 1.5, textAlign: "center" },
});

// ── Helpers ───────────────────────────────────────────────────────────────────
function eur(n: number) {
  return n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });
}

function addDays(iso: string, days: number) {
  const d = new Date(iso);
  d.setDate(d.getDate() + days);
  return formatDate(d.toISOString());
}

// ── Composant PDF ──────────────────────────────────────────────────────────────
export function DevisPDF({ devis, artisan, client }: DevisPDFProps) {
  const { contenu, numero, created_at } = devis;
  const validiteJours = contenu.validite_jours ?? 30;

  const footerLines = [
    `${artisan.raison_sociale} — SIRET ${artisan.siret}${artisan.adresse_complete ? " — " + artisan.adresse_complete : ""}`,
    artisan.assurance_decennale?.assureur
      ? `Assurance décennale : ${artisan.assurance_decennale.assureur}${artisan.assurance_decennale.numero_contrat ? " n°" + artisan.assurance_decennale.numero_contrat : ""} — Garantie décennale 10 ans (art. 1792 Code Civil)`
      : "Garantie décennale 10 ans (art. 1792 Code Civil) — Garantie biennale 2 ans",
    artisan.mediateur_nom ? `Médiateur consommateur : ${artisan.mediateur_nom}${artisan.mediateur_url ? " — " + artisan.mediateur_url : ""}` : "",
    artisan.tva_intra ? `N° TVA intracommunautaire : ${artisan.tva_intra}` : "",
  ].filter(Boolean);

  return (
    <Document title={`Devis ${numero}`} author={artisan.raison_sociale}>
      <Page size="A4" style={s.page}>

        {/* En-tête */}
        <View style={s.header}>
          <View style={s.artisanBlock}>
            <Text style={s.raisonSociale}>{artisan.raison_sociale}</Text>
            {artisan.adresse_complete && <Text>{artisan.adresse_complete}</Text>}
            {artisan.telephone && <Text>{artisan.telephone}</Text>}
            {artisan.email_pro && <Text>{artisan.email_pro}</Text>}
            <Text style={{ marginTop: 4, fontSize: 8, color: "#64748b" }}>SIRET : {artisan.siret}</Text>
            {artisan.tva_intra && <Text style={{ fontSize: 8, color: "#64748b" }}>TVA : {artisan.tva_intra}</Text>}
          </View>
          <View style={s.devisBlock}>
            <Text style={s.devisTitle}>DEVIS</Text>
            <Text style={s.devisNum}>N° {numero}</Text>
            <Text style={{ fontSize: 8, color: "#64748b", marginTop: 4 }}>Date : {formatDate(created_at)}</Text>
            <Text style={{ fontSize: 8, color: "#64748b" }}>Valable jusqu'au : {addDays(created_at, validiteJours)}</Text>
          </View>
        </View>

        {/* Parties */}
        <View style={s.partiesRow}>
          <View style={s.partieBox}>
            <Text style={s.partieTitle}>Prestataire</Text>
            <Text style={s.partieText}>{artisan.raison_sociale}</Text>
            {artisan.adresse_complete && <Text style={s.partieText}>{artisan.adresse_complete}</Text>}
            {artisan.telephone && <Text style={s.partieText}>{artisan.telephone}</Text>}
          </View>
          <View style={s.partieBox}>
            <Text style={s.partieTitle}>Client</Text>
            <Text style={s.partieText}>{client.nom}</Text>
            {client.adresse && <Text style={s.partieText}>{client.adresse}</Text>}
            {client.telephone && <Text style={s.partieText}>{client.telephone}</Text>}
            {client.email && <Text style={s.partieText}>{client.email}</Text>}
          </View>
        </View>

        {/* Objet */}
        <View style={{ marginBottom: 12 }}>
          <Text style={{ fontSize: 11, fontFamily: "Helvetica-Bold", marginBottom: 2 }}>{contenu.titre}</Text>
          {contenu.description_travaux && (
            <Text style={{ fontSize: 8.5, color: "#475569", lineHeight: 1.4 }}>{contenu.description_travaux}</Text>
          )}
          {contenu.delai_realisation && (
            <Text style={{ fontSize: 8, color: "#64748b", marginTop: 3 }}>Délai d'exécution estimé : {contenu.delai_realisation}</Text>
          )}
        </View>

        {/* Tableau des prestations */}
        <View style={s.tableHeader}>
          <View style={s.colDesc}><Text style={s.thText}>Désignation</Text></View>
          <View style={s.colQty}><Text style={s.thText}>Qté</Text></View>
          <View style={s.colUnit}><Text style={s.thText}>Unité</Text></View>
          <View style={s.colPU}><Text style={s.thText}>P.U. HT</Text></View>
          <View style={s.colTVA}><Text style={s.thText}>TVA</Text></View>
          <View style={s.colTotal}><Text style={s.thText}>Total HT</Text></View>
        </View>

        {contenu.lignes.map((ligne, i) => (
          <View key={i} style={[s.tableRow, i % 2 === 1 ? s.tableRowAlt : {}]}>
            <View style={s.colDesc}><Text style={s.tdText}>{ligne.description}</Text></View>
            <View style={s.colQty}><Text style={s.tdText}>{ligne.quantite}</Text></View>
            <View style={s.colUnit}><Text style={s.tdText}>{ligne.unite}</Text></View>
            <View style={s.colPU}><Text style={s.tdText}>{eur(ligne.prix_unitaire_ht)}</Text></View>
            <View style={s.colTVA}><Text style={s.tdText}>{ligne.tva}%</Text></View>
            <View style={s.colTotal}><Text style={s.tdText}>{eur(ligne.total_ht)}</Text></View>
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
            <Text style={s.totauxTTCLabel}>TOTAL TTC</Text>
            <Text style={s.totauxTTCValue}>{eur(contenu.total_ttc)}</Text>
          </View>
          {(artisan.acompte_pct ?? 0) > 0 && (
            <View style={{ ...s.totauxRow, marginTop: 4 }}>
              <Text style={{ ...s.totauxLabel, color: "#0369a1" }}>Acompte à la signature ({artisan.acompte_pct}%)</Text>
              <Text style={{ ...s.totauxValue, color: "#0369a1" }}>{eur(contenu.total_ttc * (artisan.acompte_pct! / 100))}</Text>
            </View>
          )}
        </View>

        {/* Conditions */}
        {contenu.conditions && (
          <View style={s.conditionsBox}>
            <Text style={s.conditionsTitle}>Conditions particulières</Text>
            <Text style={s.conditionsText}>{contenu.conditions}</Text>
          </View>
        )}

        {/* Paiement */}
        <View style={[s.conditionsBox, { backgroundColor: "#f8fafc", borderLeftColor: "#cbd5e1" }]}>
          <Text style={[s.conditionsTitle, { color: "#475569" }]}>Conditions de paiement</Text>
          <Text style={[s.conditionsText, { color: "#475569" }]}>
            {artisan.acompte_pct ? `Acompte de ${artisan.acompte_pct}% à la signature du devis. ` : ""}
            Solde payable sous {artisan.delai_paiement_jours ?? 30} jours à réception de la facture.
            Tout retard de paiement entraîne l'application de pénalités de retard au taux légal en vigueur.
            Indemnité forfaitaire de recouvrement : 40€ (décret n°2012-1115).
          </Text>
        </View>

        {/* Signatures */}
        <View style={s.signaturesRow}>
          <View style={s.signatureBox}>
            <Text style={s.signatureLabel}>Bon pour accord — Client</Text>
            <Text style={{ fontSize: 7, color: "#94a3b8", marginTop: 2 }}>Date et signature précédées de la mention "Bon pour accord"</Text>
          </View>
          <View style={s.signatureBox}>
            <Text style={s.signatureLabel}>Signature du prestataire</Text>
          </View>
        </View>

        {/* Footer légal */}
        <View style={s.footer} fixed>
          {footerLines.map((line, i) => (
            <Text key={i} style={s.footerText}>{line}</Text>
          ))}
        </View>

      </Page>
    </Document>
  );
}
