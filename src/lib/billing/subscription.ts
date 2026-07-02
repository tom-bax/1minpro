/**
 * Logique d'abonnement — **pure et testable** (aucune dépendance réseau).
 *
 * Modèle :
 *   - `trial`    : offre gratuite, limitée à TRIAL_DEVIS_LIMIT devis créés
 *   - `active`   : abonnement Pro payant, devis illimités
 *   - `past_due` : paiement en échec — on retombe sur les limites du trial
 *   - `canceled` : abonnement résilié — idem trial
 */

export type AbonnementStatus = "trial" | "active" | "past_due" | "canceled";

/** Nombre de devis offerts pendant l'essai gratuit. */
export const TRIAL_DEVIS_LIMIT = 5;

/** Statut « payant actif » donnant un accès illimité. */
export function isActive(status: string | null | undefined): boolean {
  return status === "active";
}

/**
 * Un artisan peut-il créer un nouveau devis ?
 * @param status      statut d'abonnement courant
 * @param devisCount  nombre de devis déjà créés par l'artisan
 */
export function canCreateDevis(
  status: string | null | undefined,
  devisCount: number
): { allowed: boolean; reason?: "trial_limit"; remaining: number } {
  if (isActive(status)) {
    return { allowed: true, remaining: Infinity };
  }
  const remaining = Math.max(0, TRIAL_DEVIS_LIMIT - devisCount);
  if (devisCount >= TRIAL_DEVIS_LIMIT) {
    return { allowed: false, reason: "trial_limit", remaining: 0 };
  }
  return { allowed: true, remaining };
}

/**
 * Traduit un statut d'abonnement Stripe vers notre statut interne.
 * Référence : https://stripe.com/docs/api/subscriptions/object#subscription_object-status
 */
export function mapStripeStatus(stripeStatus: string): AbonnementStatus {
  switch (stripeStatus) {
    case "active":
    case "trialing":
      return "active";
    case "past_due":
    case "unpaid":
      return "past_due";
    case "canceled":
    case "incomplete_expired":
      return "canceled";
    default:
      return "trial";
  }
}

/** Libellé d'affichage du plan. */
export function planLabel(status: string | null | undefined): string {
  switch (status) {
    case "active":
      return "Pro";
    case "past_due":
      return "Pro — paiement en attente";
    case "canceled":
      return "Résilié";
    default:
      return "Essai gratuit";
  }
}
