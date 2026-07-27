/**
 * Logique d'abonnement — **pure et testable** (aucune dépendance réseau).
 *
 * Modèle freemium :
 *   - `trial`    : offre gratuite — FREE_DEVIS_PER_MONTH devis / mois calendaire
 *                  + FREE_MODIFS_PER_DEVIS modifications IA appliquées par devis
 *   - `active`   : abonnement Pro payant — devis & modifications illimités
 *   - `past_due` : paiement en échec — on retombe sur les limites gratuites
 *   - `canceled` : abonnement résilié — idem gratuit
 */

export type AbonnementStatus = "trial" | "active" | "past_due" | "canceled";

/** Offre gratuite : devis générés par mois calendaire (compteur mensuel, remis à zéro). */
export const FREE_DEVIS_PER_MONTH = 3;

/** Offre gratuite : modifications IA appliquées par devis (via le chatbot). */
export const FREE_MODIFS_PER_DEVIS = 2;

/** Statut « payant actif » donnant un accès illimité. */
export function isActive(status: string | null | undefined): boolean {
  return status === "active";
}

/**
 * Début du mois calendaire courant, en ISO — **borne unique** du compteur
 * mensuel de devis.
 *
 * Ce calcul était dupliqué dans `devis/_actions/generate.ts` (qui **bloque**) et
 * `app/abonnement/page.tsx` (qui **affiche** « il te reste N devis »). Deux
 * copies = risque que l'écran annonce un quota différent de celui réellement
 * appliqué — l'artisan ne comprend plus pourquoi il est bloqué.
 *
 * Référentiel **UTC**, volontairement : borne unique et prévisible quel que soit
 * le fuseau de l'artisan (métropole comme DOM). Le décalage ne déplace la
 * bascule que de quelques heures autour du 1er du mois.
 *
 * @param now date de référence (défaut : maintenant) — injectable pour les tests
 */
export function currentMonthStartIso(now: Date = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

/**
 * Un artisan peut-il créer un nouveau devis ce mois-ci ?
 * @param status               statut d'abonnement courant
 * @param devisCountThisMonth  devis déjà créés par l'artisan dans le mois calendaire
 */
export function canCreateDevis(
  status: string | null | undefined,
  devisCountThisMonth: number
): { allowed: boolean; reason?: "free_month_limit"; remaining: number } {
  if (isActive(status)) {
    return { allowed: true, remaining: Infinity };
  }
  const remaining = Math.max(0, FREE_DEVIS_PER_MONTH - devisCountThisMonth);
  if (devisCountThisMonth >= FREE_DEVIS_PER_MONTH) {
    return { allowed: false, reason: "free_month_limit", remaining: 0 };
  }
  return { allowed: true, remaining };
}

/**
 * Un artisan peut-il appliquer une nouvelle modification IA à CE devis ?
 * @param status               statut d'abonnement courant
 * @param modifCountThisDevis  modifications IA déjà appliquées à ce devis
 */
export function canModifyDevis(
  status: string | null | undefined,
  modifCountThisDevis: number
): { allowed: boolean; reason?: "free_modif_limit"; remaining: number } {
  if (isActive(status)) {
    return { allowed: true, remaining: Infinity };
  }
  const remaining = Math.max(0, FREE_MODIFS_PER_DEVIS - modifCountThisDevis);
  if (modifCountThisDevis >= FREE_MODIFS_PER_DEVIS) {
    return { allowed: false, reason: "free_modif_limit", remaining: 0 };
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
      return "Gratuit";
  }
}
