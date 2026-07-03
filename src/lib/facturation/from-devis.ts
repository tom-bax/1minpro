import type { DevisContenu, LigneDevis } from "@/types/devis";
import { computeTotals } from "@/lib/devis/totals";
import type { FactureContenu } from "./types";

/**
 * Construction du contenu d'une facture à partir d'un devis accepté.
 *
 * Invariant repris du devis : **les montants sont recalculés** par `computeTotals`,
 * jamais recopiés à l'aveugle. La TVA est préservée poste par poste — un acompte
 * n'écrase JAMAIS les taux (un devis peut mélanger 5,5 / 10 / 20 %).
 */

const round2 = (n: number) => Math.round(n * 100) / 100;

type LigneInput = Omit<LigneDevis, "total_ht">;

/** HT total du devis regroupé par taux de TVA (utilise les total_ht déjà calculés). */
function htParTaux(devis: DevisContenu): Map<LigneDevis["tva"], number> {
  const m = new Map<LigneDevis["tva"], number>();
  for (const l of devis.lignes) {
    m.set(l.tva, round2((m.get(l.tva) ?? 0) + l.total_ht));
  }
  return m;
}

/**
 * Facture d'acompte : `pct` % du devis, **une ligne par taux de TVA** pour rester
 * juste fiscalement. `pct` ∈ [1, 100].
 */
export function buildAcompteContenu(
  devis: DevisContenu,
  pct: number
): { contenu: FactureContenu; acompte_pct: number } {
  if (!Number.isFinite(pct) || pct < 1 || pct > 100) {
    throw new Error(`Pourcentage d'acompte invalide : ${pct} (attendu 1–100).`);
  }

  const lignes: LigneInput[] = [...htParTaux(devis).entries()].map(([tva, ht]) => ({
    description: `Acompte ${pct} % — travaux (TVA ${tva} %)`,
    quantite: 1,
    unite: "forfait",
    prix_unitaire_ht: round2((ht * pct) / 100),
    tva,
  }));

  const { lignesWithTotals, total_ht, total_tva, total_ttc } = computeTotals(lignes);

  return {
    acompte_pct: pct,
    contenu: {
      lignes: lignesWithTotals,
      total_ht,
      total_tva,
      total_ttc,
      note: `Facture d'acompte de ${pct} % sur devis.`,
    },
  };
}

/**
 * Facture de solde : reprend l'intégralité des prestations du devis et déduit,
 * **sur le total**, les acomptes déjà facturés (le détail TVA reste sur le
 * montant plein — la déduction d'acompte est un net à payer, pas une ligne).
 */
export function buildSoldeContenu(
  devis: DevisContenu,
  acomptesDeduitsTtc = 0
): { contenu: FactureContenu; net_a_payer_ttc: number } {
  const lignes: LigneInput[] = devis.lignes.map((l) => ({
    description: l.description,
    quantite: l.quantite,
    unite: l.unite,
    prix_unitaire_ht: l.prix_unitaire_ht,
    tva: l.tva,
  }));

  const { lignesWithTotals, total_ht, total_tva, total_ttc } = computeTotals(lignes);
  const acomptes = round2(Math.max(0, acomptesDeduitsTtc));
  const net_a_payer_ttc = round2(total_ttc - acomptes);

  return {
    net_a_payer_ttc,
    contenu: {
      lignes: lignesWithTotals,
      total_ht,
      total_tva,
      total_ttc,
      acomptes_deduits_ttc: acomptes,
      note:
        acomptes > 0
          ? `Solde après déduction de ${acomptes.toFixed(2)} € d'acompte(s).`
          : "Facture de solde.",
    },
  };
}

/**
 * Avoir : annule une facture émise. Les montants restent **positifs** (un avoir
 * est un crédit signalé par son type, pas une facture négative) et sont recopiés
 * tels quels depuis la facture annulée.
 */
export function buildAvoirContenu(factureContenu: FactureContenu, motif?: string): FactureContenu {
  return {
    ...factureContenu,
    acomptes_deduits_ttc: undefined,
    note: motif?.trim() ? `Avoir — ${motif.trim()}` : "Avoir sur facture.",
  };
}
