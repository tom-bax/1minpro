/**
 * Budget de temps d'une exécution planifiée — **pur et testable**.
 *
 * POURQUOI. Une fonction serverless est coupée NET à `maxDuration`. Une boucle
 * qui envoie des emails et met la base à jour juste après n'a aucune garantie
 * d'atteindre la mise à jour : coupée entre les deux, l'email est parti mais le
 * devis n'est pas marqué comme relancé — et le client reçoit la même relance le
 * lendemain. Sur un envoi SORTANT vers le client de l'artisan, c'est l'artisan
 * qui passe pour un importun.
 *
 * On s'arrête donc AVANT la coupure, de nous-mêmes, en laissant assez de marge
 * pour terminer proprement l'itération en cours et rendre compte de ce qui
 * reste. Ce qui n'a pas été traité l'est à l'exécution suivante — à condition
 * que l'ordre de traitement soit déterministe, faute de quoi les mêmes éléments
 * repasseraient indéfiniment devant les autres.
 */

/**
 * Marge conservée avant la coupure dure de la plateforme.
 *
 * Doit couvrir le pire cas d'UNE itération (lecture + envoi + écriture) plus la
 * sérialisation de la réponse. Une relance coûte ~1 à 3 s en conditions réelles.
 */
export const MARGE_COUPURE_MS = 10_000;

/**
 * Reste-t-il du temps pour une itération de plus ?
 *
 * `maxDurationSec` est la valeur déclarée par la route (`export const
 * maxDuration`) : la source de vérité est la même des deux côtés, sans quoi le
 * budget protégerait d'une limite qui n'existe pas.
 */
export function tempsRestant(
  debutMs: number,
  maintenantMs: number,
  maxDurationSec: number,
  margeMs: number = MARGE_COUPURE_MS
): number {
  const limite = maxDurationSec * 1000 - margeMs;
  return Math.max(0, limite - (maintenantMs - debutMs));
}

/** Faux dès qu'il ne reste plus de quoi terminer une itération sereinement. */
export function peutContinuer(
  debutMs: number,
  maintenantMs: number,
  maxDurationSec: number,
  margeMs: number = MARGE_COUPURE_MS
): boolean {
  return tempsRestant(debutMs, maintenantMs, maxDurationSec, margeMs) > 0;
}
