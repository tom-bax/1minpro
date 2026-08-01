import { shouldApplySubscriptionEvent } from "@/lib/billing/webhook-ordering";

/**
 * Que faire d'un événement d'abonnement Stripe — **règle pure et testable**.
 *
 * POURQUOI L'EXTRAIRE. C'est le chemin de l'argent, et il est le seul qu'on ne
 * puisse pas exécuter en test : il faut un vrai Stripe et un vrai paiement. La
 * logique, elle, se teste — et elle est plus subtile qu'elle en a l'air, parce
 * qu'elle combine trois questions qui se ressemblent :
 *
 *   • à quel profil cet événement se rapporte-t-il ?
 *   • cet événement est-il en retard sur un plus récent déjà appliqué ?
 *   • et si aucun profil ne correspond — ce qui veut dire qu'un artisan a payé
 *     sans rien recevoir ?
 *
 * Le webhook retrouve normalement l'artisan par son `stripe_customer_id`. Quand
 * ce rattachement manque, `checkout.session.completed` porte encore
 * `client_reference_id` : c'est le filet qui évite qu'un paiement encaissé reste
 * sans effet.
 */

export type ProfilTrouve = {
  id: string;
  subscription_updated_at?: string | null;
} | null | undefined;

export type PlanWebhook =
  /** Profil identifié par le client Stripe : appliquer directement. */
  | { action: "appliquer" }
  /**
   * Profil retrouvé par `client_reference_id` seulement. Rattacher le client
   * Stripe au profil AVANT d'appliquer, pour que les événements suivants (qui
   * ne portent pas cette référence) le trouvent à leur tour.
   */
  | { action: "rattacher_puis_appliquer"; userId: string }
  /** Événement plus ancien que le dernier appliqué : ne pas régresser l'état. */
  | { action: "ignorer_hors_sequence" }
  /**
   * Aucun profil. Un paiement a peut-être été encaissé sans contrepartie :
   * c'est l'incident à ne jamais perdre en silence.
   */
  | { action: "orphelin" };

export function planWebhookUpdate(params: {
  /** Profil trouvé via `stripe_customer_id`. */
  parCustomer: ProfilTrouve;
  /** Profil trouvé via `client_reference_id`, si on a dû chercher. */
  parUserId: ProfilTrouve;
  /** `client_reference_id` porté par l'événement, s'il y en a un. */
  fallbackUserId: string | null | undefined;
  /** Horodatage de l'ÉVÉNEMENT Stripe (pas du traitement). */
  eventIso: string;
}): PlanWebhook {
  const { parCustomer, parUserId, fallbackUserId, eventIso } = params;

  if (parCustomer) {
    return shouldApplySubscriptionEvent(parCustomer.subscription_updated_at, eventIso)
      ? { action: "appliquer" }
      : { action: "ignorer_hors_sequence" };
  }

  if (fallbackUserId && parUserId) {
    // L'ordre compte : hors séquence, on ne rattache pas non plus — sinon un
    // événement périmé viendrait réécrire un rattachement déjà correct.
    return shouldApplySubscriptionEvent(parUserId.subscription_updated_at, eventIso)
      ? { action: "rattacher_puis_appliquer", userId: fallbackUserId }
      : { action: "ignorer_hors_sequence" };
  }

  return { action: "orphelin" };
}

/** Ce qui a empêché d'appliquer l'événement — ou le fait qu'il l'a été. */
export type IssueWebhook =
  /** Événement appliqué (ou volontairement ignoré car hors séquence). */
  | "traite"
  /** Base injoignable en lecture ou en écriture — panne, donc passagère. */
  | "panne"
  /** Lecture réussie, mais aucun profil ne correspond à ce client Stripe. */
  | "aucun_profil";

/** Réponse à faire à Stripe, qui décide s'il rejoue l'événement ou non. */
export type SuiteWebhook = "accuser_reception" | "rejouer";

/**
 * Faut-il laisser Stripe rejouer l'événement ? — **règle pure et testable**.
 *
 * Elle était implicite, et jouée à l'envers sur le seul chemin qui touche à
 * l'argent : sur une panne de lecture, le code concluait « aucun profil
 * correspondant », répondait 200, et Stripe ne rejouait JAMAIS. L'artisan était
 * débité et son abonnement ne s'activait pas — définitivement, sans que rien ne
 * puisse rattraper.
 *
 * Une panne est passagère : c'est exactement ce que le mécanisme de reprise de
 * Stripe existe pour absorber. Un orphelin avéré, lui, ne se répare pas en
 * réessayant — le rejouer indéfiniment noierait l'alerte qui, elle, demande une
 * intervention.
 */
export function suiteWebhook(issue: IssueWebhook): SuiteWebhook {
  return issue === "panne" ? "rejouer" : "accuser_reception";
}
