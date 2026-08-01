/**
 * Messages transverses destinés à l'artisan — **une seule formulation par cas**.
 *
 * Règle du produit : **zéro jargon technique à l'écran**. Pas de nom de variable
 * d'environnement, pas de nom de fournisseur, pas de message d'API brut, pas de
 * terme de développeur. L'artisan est sur un chantier ; ce qu'il lui faut, c'est
 * quoi faire maintenant.
 *
 * Ces constantes existent parce que les mêmes situations étaient formulées
 * différemment — ou en jargon — à douze endroits. « Non authentifié » ne dit
 * rien à personne : ni ce qui s'est passé, ni le geste qui répare.
 *
 * `messages-artisan.test.ts` interdit structurellement le retour du jargon dans
 * tout ce que l'artisan peut lire.
 */

/** Session perdue ou expirée sur une action (les PAGES, elles, redirigent). */
export const SESSION_EXPIREE =
  "Ta session a expiré. Reconnecte-toi pour continuer — rien n'est perdu.";

/**
 * Fonction IA momentanément hors service (clé absente côté hébergement).
 *
 * Ne nomme ni le fournisseur ni la variable manquante : l'artisan n'a aucune
 * action possible dessus, et c'est à nous de le savoir, pas à lui.
 */
export const IA_INDISPONIBLE =
  "Cette fonction est momentanément indisponible. Réessaie dans un moment — ton travail est conservé.";

/** Paiement non disponible (configuration d'encaissement incomplète). */
export const PAIEMENT_INDISPONIBLE =
  "Le paiement n'est pas encore disponible. Réessaie plus tard — tu gardes ton accès en attendant.";
