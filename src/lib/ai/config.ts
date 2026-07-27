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
 */
export const AI_TIMEOUT_MS = {
  /** Génération d'un devis, photos comprises. */
  generateDevis: 90_000,
  /** Tour de chat de modification. */
  chatDevis: 45_000,
  /** Import d'une grille tarifaire. */
  importPrestations: 45_000,
  /** Démo publique — plus court : le repli déterministe prend le relais. */
  demo: 30_000,
} as const;

/**
 * Nouvelles tentatives automatiques du SDK sur erreur réseau ou 5xx.
 *
 * Une seule : au-delà, l'attente cumulée devient perceptible pour l'artisan et
 * le coût double sans garantie de succès.
 */
export const AI_MAX_RETRIES = 1;

/** Nombre max de messages d'historique renvoyés au chat (garde-fou coût). */
export const AI_CHAT_MAX_HISTORY = 20;

/** Nombre maximum de photos jointes à une génération (garde-fou coût vision). */
export const MAX_DEVIS_IMAGES = 3;

/** Photo de chantier jointe : `data` = base64 sans le préfixe `data:`. */
export type DevisImage = {
  mediaType: "image/jpeg" | "image/png" | "image/webp";
  data: string;
};
