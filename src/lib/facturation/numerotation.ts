/**
 * Format du numéro de facture. **La séquence** est attribuée atomiquement par la
 * fonction Postgres `next_facture_numero` (cf. migration 005) — ce module ne
 * porte que le format, pour cohérence et test unitaire.
 */

/** Construit un numéro de facture affichable à partir d'une année et d'une séquence. */
export function formatFactureNumero(annee: number, sequence: number): string {
  return `FAC-${annee}-${String(sequence).padStart(4, "0")}`;
}
