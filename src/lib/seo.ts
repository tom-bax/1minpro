/**
 * Constantes SEO / partage social — **source unique**.
 *
 * Avant ce module, seule la landing déclarait `openGraph`. Toute autre page
 * publique (inscription, connexion…) partagée sur WhatsApp, LinkedIn ou SMS
 * s'affichait **sans aperçu** : pas d'image, pas de description. Pour un produit
 * qui se prospecte par lien envoyé à des artisans, c'est du clic perdu.
 *
 * Le layout racine applique désormais ces valeurs par défaut ; chaque page reste
 * libre de les surcharger (la landing le fait avec un titre plus vendeur).
 */

/** Origine canonique du site. */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://1minpro.com";

/** Nom de marque affiché dans les cartes de partage. */
export const SITE_NAME = "1minpro";

/** Carte sociale 1200×630 (ratio recommandé OG / Twitter). */
export const SOCIAL_CARD = {
  url: "/brand/social-card.png",
  width: 1200,
  height: 630,
  alt: "1minpro — le devis prend forme pendant que le chantier est encore frais",
} as const;

/** Titre par défaut (pages sans titre propre). */
export const DEFAULT_TITLE = "1minpro — Le compagnon devis des artisans";

/** Description par défaut. */
export const DEFAULT_DESCRIPTION =
  "Photo ou voix du chantier, tarifs de l’artisan, devis prêt à relire : 1minpro raccourcit le chemin entre la visite et l’envoi au client.";
