import { track } from "@vercel/analytics";

/**
 * Suivi de conversion — sobre et sans cookie (Vercel Web Analytics).
 *
 * Choix produit (2026-07) : mesure d'audience **sans cookie ni identifiant
 * persistant**. Conforme aux lignes directrices CNIL sur la mesure d'audience
 * → **aucun bandeau de consentement requis**, ce qui colle à la direction de
 * marque (« pas de clutter SaaS »). Voir docs/WEB-EXPERIENCE.md.
 *
 * L'union `ConversionEvent` est **fermée** : on ne trace que les étapes clés du
 * funnel, jamais des events ad hoc. Ajouter une étape = l'ajouter ici.
 */
export type ConversionEvent =
  | "signup_completed" // compte artisan créé
  | "prestations_imported" // grille tarifaire importée (activation du wedge « TES prix »)
  | "devis_generated" // devis chiffré par l'IA
  | "devis_sent" // devis envoyé/partagé au client
  | "devis_accepted" // devis accepté en ligne par le client
  | "checkout_started"; // passage à l'offre Pro (Stripe) initié

/** Valeurs de propriété acceptées par Vercel Analytics. */
type ConversionProps = Record<string, string | number | boolean | null>;

/**
 * Enregistre une conversion. **No-op silencieux** si l'analytics n'est pas
 * activé ou échoue : l'observabilité produit ne doit JAMAIS interrompre un
 * parcours utilisateur (même contrat de résilience que Sentry / rate-limit).
 */
export function trackConversion(
  event: ConversionEvent,
  props?: ConversionProps
): void {
  try {
    track(event, props);
  } catch {
    // Silencieux par conception : ne jamais casser un flux pour une métrique.
  }
}
