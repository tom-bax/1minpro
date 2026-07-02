import type { LigneDevis } from "@/types/devis";

/**
 * Calcul des totaux d'un devis — **la** fonction la plus critique du produit.
 *
 * Invariant fondateur : l'IA ne calcule JAMAIS les montants. Toute ligne issue
 * du modèle passe ici, côté serveur, avant d'être persistée ou affichée.
 * (Déplacée depuis `types/devis.ts` : un fichier de types ne porte pas de logique.)
 */
export function computeTotals(lignes: Omit<LigneDevis, "total_ht">[]): {
  lignesWithTotals: LigneDevis[];
  total_ht: number;
  total_tva: number;
  total_ttc: number;
} {
  const lignesWithTotals = lignes.map((l) => ({
    ...l,
    total_ht: Math.round(l.quantite * l.prix_unitaire_ht * 100) / 100,
  }));

  const total_ht =
    Math.round(lignesWithTotals.reduce((s, l) => s + l.total_ht, 0) * 100) /
    100;

  const total_tva =
    Math.round(
      lignesWithTotals.reduce(
        (s, l) => s + l.total_ht * (l.tva / 100),
        0
      ) * 100
    ) / 100;

  const total_ttc = Math.round((total_ht + total_tva) * 100) / 100;

  return { lignesWithTotals, total_ht, total_tva, total_ttc };
}
