/**
 * Authentification des tâches planifiées (Vercel Cron).
 *
 * ⚠️ **Exception au skip-gracieux du projet.** Les services optionnels
 * (Anthropic, Resend, Stripe…) dégradent en silence quand ils ne sont pas
 * configurés, parce qu'ils ne font qu'*enrichir* l'expérience. Un endpoint de
 * cron, lui, déclenche une action **sortante et irréversible** : l'envoi d'emails
 * de relance aux clients des artisans.
 *
 * Sans secret configuré, l'ancienne logique laissait donc l'URL **publiquement
 * appelable** : n'importe qui pouvant deviner `/api/cron/relances` déclenchait
 * un envoi en masse (nuisance pour les clients, coût, et réputation du domaine
 * d'envoi dégradée). La règle est inversée ici : **pas de secret ⇒ pas d'exécution.**
 */

export type CronAuthVerdict =
  | { ok: true }
  | { ok: false; status: 401 | 503; error: string };

/**
 * Vérifie l'en-tête d'autorisation d'un appel de cron.
 *
 * Vercel Cron envoie automatiquement `Authorization: Bearer $CRON_SECRET`
 * lorsque la variable est définie sur le projet.
 *
 * @param authorizationHeader en-tête `Authorization` reçu (ou null)
 * @param secret              `CRON_SECRET` attendu (ou undefined si non configuré)
 */
export function verifyCronAuth(
  authorizationHeader: string | null | undefined,
  secret: string | null | undefined
): CronAuthVerdict {
  // Non configuré → on refuse d'exécuter (503), au lieu d'ouvrir l'endpoint.
  if (!secret) {
    return {
      ok: false,
      status: 503,
      error: "Tâche planifiée non configurée.",
    };
  }

  if (authorizationHeader !== `Bearer ${secret}`) {
    return { ok: false, status: 401, error: "Non autorisé" };
  }

  return { ok: true };
}
