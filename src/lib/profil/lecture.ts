/**
 * Que faire du profil avant de chiffrer — **règle pure et testable**.
 *
 * Le catalogue avait déjà son garde-fou (`decideCatalogue`) : une lecture en
 * échec ne devient pas un catalogue vide. Le PROFIL, lu dans la même
 * `Promise.all` trois lignes plus haut, n'en avait aucun — son erreur n'était
 * même pas déstructurée. Or il porte des valeurs qui changent les CHIFFRES :
 *
 *   • `abonnement_status` absent  → l'artisan Pro repasse à l'offre gratuite et
 *     se voit refuser son 4ᵉ devis du mois. Il paie, et on lui dit non.
 *   • `marge_materiaux_pct` absent → marge générique (20 %) appliquée aux
 *     matériaux d'un devis que l'artisan va envoyer à son client.
 *   • `taux_horaire` absent       → prix de main-d'œuvre calculé à 0 (ou 45 €/h
 *     dans le chat) au lieu du sien.
 *   • `metier` absent             → un carreleur reçoit un devis « plaquiste ».
 *   • `raison_sociale` absente    → devis signé « L'artisan ».
 *
 * Aucun de ces cas ne produit d'erreur visible : le devis sort, plausible et
 * faux. C'est exactement le dommage contre lequel le garde-fou du catalogue
 * existe — un devis faux est pire que pas de devis.
 *
 * Distinguer ABSENT de ILLISIBLE reste nécessaire : sur un compte tout neuf, la
 * ligne de profil peut manquer légitimement, et refuser de générer là serait
 * gratuitement bloquant. `.maybeSingle()` sépare les deux ; `.single()`, lui,
 * rend une erreur quand il n'y a aucune ligne et les confond.
 */

export type ProfilRead = {
  /** Ligne de profil, ou `null` quand il n'y en a pas. */
  data: unknown;
  /** Erreur de lecture éventuelle. */
  error: unknown;
};

export type ProfilDecision =
  /** Profil lu : utiliser ses valeurs. */
  | "ok"
  /** Aucun profil enregistré — légitime sur un compte neuf, valeurs par défaut. */
  | "absent"
  /** Profil illisible : ne pas chiffrer avec des valeurs qui ne sont pas les siennes. */
  | "refus";

export function decideProfil(read: ProfilRead): ProfilDecision {
  if (read.error) return "refus";
  if (read.data === null || read.data === undefined) return "absent";
  return "ok";
}

/**
 * Ce qu'on dit à l'artisan quand son profil n'a pas pu être lu.
 *
 * Même promesse que pour le catalogue : on ne lui glisse pas un devis chiffré
 * sur des valeurs génériques sans le lui dire.
 */
export const PROFIL_INDISPONIBLE =
  "Tes réglages n'ont pas pu être chargés. On ne va pas chiffrer avec des valeurs qui ne sont pas les tiennes — réessaie dans un moment.";
