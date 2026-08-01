/**
 * Configuration IA — **source unique** pour le modèle et les budgets de tokens.
 *
 * Avant ce module, `MODEL` était dupliqué dans `generate.ts` et la route chat :
 * un changement de modèle demandait deux edits synchronisés (et la CI vérifie
 * la cohérence). Tout passage à un nouveau modèle se fait ici, une fois.
 */

/** Modèle utilisé pour toutes les features IA du produit. */
export const AI_MODEL = "claude-sonnet-4-6";

/** Budget de tokens de sortie par usage. */
export const AI_MAX_TOKENS = {
  /** Génération complète d'un devis structuré (tool_use forcé). */
  generateDevis: 4096,
  /** Tour de chat de modification d'un devis existant. */
  chatDevis: 2048,
  /** Import express : parsing d'une grille tarifaire collée en prestations. */
  importPrestations: 3072,
} as const;

/**
 * Délai maximal d'un appel Anthropic, en millisecondes.
 *
 * Sans timeout explicite, un appel qui traîne occupe la fonction jusqu'à la
 * limite de la plateforme : l'artisan reste devant un indicateur de chargement
 * sans fin, puis reçoit une erreur d'infrastructure illisible. Avec cette borne,
 * l'échec devient **rapide, prévisible et traduisible** en message actionnable.
 *
 * Valeurs calibrées sur l'usage réel : une génération avec photos (vision) est
 * la plus longue ; un tour de chat et un import sont nettement plus courts.
 *
 * TOUTES doivent rester sous `MAX_DURATION_SECONDES` — le plafond de la fonction
 * serverless — marge de rendu comprise. `generateDevis` valait 90 s alors
 * qu'aucune fonction ne vit aussi longtemps : la plateforme coupait AVANT que le
 * code ait pu rendre son message, et l'artisan recevait une erreur
 * d'infrastructure au lieu d'une explication. `config.test.ts` verrouille
 * désormais cet invariant.
 */
export const AI_TIMEOUT_MS = {
  /** Génération d'un devis, photos comprises. */
  generateDevis: 50_000,
  /** Tour de chat de modification. */
  chatDevis: 45_000,
  /** Import d'une grille tarifaire. */
  importPrestations: 45_000,
  /** Démo publique — plus court : le repli déterministe prend le relais. */
  demo: 30_000,
} as const;

/**
 * Durée maximale déclarée par les segments qui hébergent un appel IA.
 *
 * 60 s est le plafond garanti par TOUS les plans Vercel : le choisir rend le
 * comportement identique quel que soit le plan, plutôt que dépendant d'un défaut
 * de plateforme invisible depuis le code. Chaque page/route concernée en fait
 * son `export const maxDuration`.
 *
 * Relever cette valeur suppose de vérifier d'abord ce que le plan autorise — et
 * de relever `AI_TIMEOUT_MS` en même temps, jamais l'un sans l'autre.
 */
export const MAX_DURATION_SECONDES = 60;

/** Marge laissée au code pour rendre sa réponse après un appel IA au maximum. */
export const MARGE_RENDU_MS = 5_000;

/**
 * Nouvelles tentatives automatiques du SDK sur erreur réseau ou 5xx.
 *
 * **Zéro** — et ce n'est pas un renoncement, c'est une contrainte arithmétique.
 * Le SDK réessaie APRÈS le délai écoulé : une reprise double le budget réel
 * (`délai × (1 + reprises)`). Avec une fonction plafonnée à 60 s, une reprise
 * imposerait des délais de 27 s par tentative — trop court pour une génération
 * avec photos. Et une reprise silencieuse qui dépasse le plafond ne donne pas
 * une seconde chance : elle transforme un message d'erreur lisible en coupure
 * brute de la plateforme, après le double de l'attente.
 *
 * Ce qu'on perd est repris par le produit : l'artisan est explicitement invité à
 * réessayer, et son brouillon est conservé. Il choisit, plutôt que d'attendre.
 */
export const AI_MAX_RETRIES = 0;

/** Nombre max de messages d'historique renvoyés au chat (garde-fou coût). */
export const AI_CHAT_MAX_HISTORY = 20;

/** Nombre maximum de photos jointes à une génération (garde-fou coût vision). */
export const MAX_DEVIS_IMAGES = 3;

/** Photo de chantier jointe : `data` = base64 sans le préfixe `data:`. */
export type DevisImage = {
  mediaType: "image/jpeg" | "image/png" | "image/webp";
  data: string;
};
