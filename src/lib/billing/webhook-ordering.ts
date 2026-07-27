/**
 * Protection contre les **événements Stripe hors séquence**.
 *
 * Stripe ne garantit **pas** l'ordre de livraison des webhooks (ni l'unicité :
 * un même événement peut être rejoué). Sans garde, un
 * `customer.subscription.updated` arrivé en retard peut réactiver un abonnement
 * déjà résilié par `customer.subscription.deleted` — l'artisan garde alors un
 * accès Pro qu'il ne paie plus, ou perd un accès qu'il paie.
 *
 * Règle : on applique une mise à jour d'abonnement seulement si l'événement est
 * **au moins aussi récent** que le dernier déjà appliqué. L'horodatage de
 * référence est celui de l'**événement Stripe** (`event.created`), pas l'heure de
 * traitement — seul l'ordre côté Stripe fait foi.
 */

/** Convertit `event.created` (secondes epoch) en ISO. */
export function eventCreatedIso(createdEpochSeconds: number): string {
  return new Date(createdEpochSeconds * 1000).toISOString();
}

/**
 * L'événement doit-il être appliqué au profil ?
 *
 * @param lastAppliedIso  `subscription_updated_at` stocké (ISO), ou null si jamais mis à jour
 * @param eventIso        horodatage ISO de l'événement Stripe
 * @returns `true` si l'événement est nouveau ou au moins aussi récent
 *
 * Un événement **strictement plus ancien** est ignoré. À horodatage **égal**, on
 * applique : Stripe émet parfois plusieurs événements dans la même seconde, et
 * rejouer une mise à jour identique est inoffensif (opération idempotente).
 */
export function shouldApplySubscriptionEvent(
  lastAppliedIso: string | null | undefined,
  eventIso: string
): boolean {
  if (!lastAppliedIso) return true;

  const last = Date.parse(lastAppliedIso);
  const current = Date.parse(eventIso);

  // Horodatage stocké illisible → on n'a aucune raison de bloquer la mise à jour.
  if (Number.isNaN(last)) return true;
  // Horodatage d'événement illisible → on ne prend pas le risque d'écraser.
  if (Number.isNaN(current)) return false;

  return current >= last;
}
