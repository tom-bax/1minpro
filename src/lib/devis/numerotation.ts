/**
 * Numérotation des devis — **pure et testable**.
 *
 * Pendant que les FACTURES tirent leur séquence d'une fonction Postgres atomique
 * (`next_facture_numero`, migration 005) protégée par un index unique, les DEVIS
 * numérotent depuis un `count(*)` applicatif. Ce module isole la règle qui rend
 * ce comptage sûr : **un compteur qu'on n'a pas pu lire ne numérote pas**.
 *
 * Sans ça, un `count` en échec vaut `null`, la séquence repart à 1, et l'artisan
 * envoie à son client un `DEV-AAAA-001` en double. Aucun garde-fou en base ne le
 * rattrape : `devis.numero` n'a pas d'index unique.
 *
 * Pendant du `formatFactureNumero` de `lib/facturation/numerotation.ts`.
 */

/** Construit un numéro de devis affichable à partir d'une année et d'une séquence. */
export function formatDevisNumero(annee: number, sequence: number): string {
  return `DEV-${annee}-${String(sequence).padStart(3, "0")}`;
}

/**
 * Séquence à attribuer au prochain devis, ou `null` si le compteur est
 * inexploitable — auquel cas l'appelant doit renoncer, jamais deviner.
 *
 * @param count  résultat du `count: "exact"` (null si la requête a échoué)
 * @param error  erreur éventuelle de cette même requête
 */
export function nextDevisSequence(
  count: number | null | undefined,
  error: unknown
): number | null {
  if (error) return null;
  if (typeof count !== "number" || !Number.isFinite(count) || count < 0) return null;
  return count + 1;
}
