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

/** Nombre max de messages d'historique renvoyés au chat (garde-fou coût). */
export const AI_CHAT_MAX_HISTORY = 20;

/** Nombre maximum de photos jointes à une génération (garde-fou coût vision). */
export const MAX_DEVIS_IMAGES = 3;

/** Photo de chantier jointe : `data` = base64 sans le préfixe `data:`. */
export type DevisImage = {
  mediaType: "image/jpeg" | "image/png" | "image/webp";
  data: string;
};
