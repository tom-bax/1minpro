/**
 * Que faire du catalogue avant de générer — **règle pure et testable**.
 *
 * C'est le garde-fou du wedge « TES prix ». Trois situations, trois conduites,
 * et deux d'entre elles se ressemblaient dangereusement :
 *
 *   • catalogue LU et NON VIDE  → prompt calibré sur les prix de l'artisan
 *   • catalogue LU et VIDE      → prix de marché, choix assumé (compte neuf)
 *   • catalogue ILLISIBLE       → on ne génère pas
 *
 * Le troisième cas produisait exactement le même résultat que le deuxième :
 * `data` à `null` devenait un tableau vide, et le prompt générique prenait le
 * relais. L'artisan recevait un devis chiffré sur des tarifs qui ne sont pas les
 * siens, présenté sans le moindre signe distinctif — et pouvait l'envoyer tel
 * quel à son client. Un devis faux est pire que pas de devis.
 */

export type CatalogueRead = {
  rows: readonly unknown[];
  /** Erreur de lecture éventuelle. */
  error: unknown;
  /** Lecture interrompue avant épuisement (pagination coupée). */
  truncated: boolean;
};

export type CatalogueDecision =
  /** Chiffrer sur les prix de l'artisan. */
  | "calibre"
  /** Chiffrer sur des prix de marché — catalogue réellement vide. */
  | "prix_marche"
  /** Ne pas générer : on ignore ce que contient le catalogue. */
  | "refus";

export function decideCatalogue(read: CatalogueRead): CatalogueDecision {
  // Une lecture partielle est aussi disqualifiante qu'une erreur : les
  // prestations manquantes seraient chiffrées hors catalogue, sans le dire.
  if (read.error || read.truncated) return "refus";
  if (read.rows.length === 0) return "prix_marche";
  return "calibre";
}
