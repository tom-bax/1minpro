/**
 * Découpage d'une liste en pages — **pur et testable**.
 *
 * CE QUE ÇA FERME. `liste-totaux.ts` a rendu le total exact et la troncature
 * annoncée : un artisan à 1 240 devis lit désormais « 1 240 devis au total ·
 * les 1 000 plus récents sont listés ci-dessous ». Honnête, mais il ne pouvait
 * toujours pas ATTEINDRE les 240 plus anciens. Ce module leur donne une adresse.
 *
 * ## Deux décisions, et leurs raisons
 *
 * **La taille de page vaut la fenêtre existante (1 000).** Les commandes de
 * navigation n'apparaissent donc qu'au-delà — exactement le cas qui était
 * cassé. Rien ne change pour un artisan qui a moins de mille devis : il voit la
 * même page qu'hier. Réduire cette taille rendrait les listes plus légères sur
 * téléphone, mais c'est un arbitrage de produit, pas un correctif : il se fait
 * en changeant `TAILLE_PAGE` ici, et l'affichage suit partout.
 *
 * **La page vit dans l'URL.** Elle est donc partageable, mémorisable, et
 * survit à un retour arrière. Une page gardée en mémoire de composant se perd
 * au moindre rechargement — sur un chantier, avec une connexion qui saute,
 * c'est la différence entre « je retrouve où j'en étais » et « je recommence ».
 */

import { FENETRE_LISTE } from "./liste-totaux";

/** Lignes par page. Alignée sur la fenêtre déjà demandée à la base. */
export const TAILLE_PAGE = FENETRE_LISTE;

export type Pagination = {
  /** Page courante, bornée à un intervalle valide. Toujours >= 1. */
  page: number;
  /** Nombre total de pages. Toujours >= 1, même sur une liste vide. */
  pages: number;
  /** Bornes 0-indexées à passer à `.range(premier, dernier)`. */
  premier: number;
  dernier: number;
  /** Rangs 1-indexés pour l'affichage. Valent 0 quand la liste est vide. */
  debutAffiche: number;
  finAffiche: number;
  precedente: number | null;
  suivante: number | null;
  /** Vrai dès qu'il y a plus d'une page — seul cas où on montre des commandes. */
  necessaire: boolean;
};

/**
 * Lit un numéro de page depuis un paramètre d'URL, sans jamais faire confiance.
 *
 * `?page=0`, `?page=-3`, `?page=abc`, `?page=1e9`, `?page[]=2` : tout ce qui
 * n'est pas un entier positif ramène à la page 1. Une valeur aberrante venue
 * de l'URL ne doit produire ni écran vide, ni erreur, ni requête absurde.
 */
export function lirePage(valeur: string | string[] | undefined): number {
  const brut = Array.isArray(valeur) ? valeur[0] : valeur;
  if (typeof brut !== "string" || !/^\d+$/.test(brut.trim())) return 1;
  const n = Number(brut.trim());
  if (!Number.isSafeInteger(n) || n < 1) return 1;
  return n;
}

export function paginer({
  total,
  page,
  taille = TAILLE_PAGE,
}: {
  total: number;
  page: number;
  taille?: number;
}): Pagination {
  const t = Number.isSafeInteger(taille) && taille > 0 ? taille : TAILLE_PAGE;
  const nb = Number.isSafeInteger(total) && total > 0 ? total : 0;

  // Une liste vide compte UNE page, pas zéro : « page 1 sur 0 » n'a pas de sens
  // et la borne de la page courante deviendrait incalculable.
  const pages = Math.max(1, Math.ceil(nb / t));

  // Une page hors intervalle est ramenée dans l'intervalle plutôt que rendue
  // vide : `?page=99` sur une liste de deux pages doit montrer la dernière,
  // pas un écran qui laisse croire que tout a disparu.
  const courante = Math.min(Math.max(1, page), pages);

  const premier = (courante - 1) * t;
  const dernier = premier + t - 1;

  return {
    page: courante,
    pages,
    premier,
    dernier,
    debutAffiche: nb === 0 ? 0 : premier + 1,
    finAffiche: Math.min(premier + t, nb),
    precedente: courante > 1 ? courante - 1 : null,
    suivante: courante < pages ? courante + 1 : null,
    necessaire: pages > 1,
  };
}
