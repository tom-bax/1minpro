/**
 * Total d'une liste — **pur et testable**.
 *
 * LE DÉFAUT QUE CE MODULE FERME. `/app/devis` et `/app/factures` affichaient le
 * nombre de lignes ramenées comme s'il s'agissait du total :
 *
 *     `${devisList?.length ?? 0} devis au total`
 *
 * Or l'API Supabase plafonne toute requête à 1000 lignes **sans le signaler**
 * (cf. `lib/supabase/paginate.ts`). Un artisan à 1 240 devis lisait donc
 * « 1000 devis au total » : pas une liste tronquée qu'on peut remarquer, un
 * **chiffre faux**, présenté comme un total, et parfaitement plausible.
 *
 * C'est la même famille que « une erreur n'est jamais un zéro » : une valeur
 * fausse et crédible, jamais une erreur visible.
 *
 * LA CORRECTION tient en deux mouvements que ce module encode :
 *
 *   1. le **total** vient d'un `count: "exact"` calculé par Postgres, que le
 *      plafond de lignes n'affecte pas ;
 *   2. la **fenêtre** de lignes affichées est explicite (`.range`), et quand
 *      elle ne couvre pas tout, on le DIT. Une troncature annoncée n'est plus
 *      un mensonge : c'est une information.
 *
 * `count` obéit au même piège que `data` : il vaut `null` quand la lecture
 * échoue **comme** quand il n'y a rien. On ne l'interprète donc jamais sans
 * avoir écarté l'erreur d'abord.
 */

/**
 * Fenêtre de lignes demandée à la base pour l'affichage.
 *
 * Volontairement égale à l'ancien plafond implicite : la correction ne retire
 * aucune ligne à personne. Ce qui change, c'est qu'elle est désormais
 * **demandée** au lieu d'être subie, et **annoncée** quand elle tronque.
 */
export const FENETRE_LISTE = 1000;

export type ResumeListe =
  | { etat: "erreur" }
  | { etat: "vide" }
  | { etat: "pret"; total: number; affichees: number; tronquee: boolean; libelle: string };

/**
 * Espace fine insécable, séparateur de milliers du français.
 *
 * Écrit en dur plutôt que via `toLocaleString` : le résultat d'ICU varie d'une
 * version de Node à l'autre (espace insécable puis espace fine insécable). Une
 * mise en forme qui change selon la machine rend un test soit faux, soit
 * inutile.
 */
const MILLIERS = "\u202f";

export function formaterNombre(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, MILLIERS);
}

export type NomListe = { singulier: string; pluriel: string };

/**
 * Décide l'état d'une liste et le libellé exact de son total.
 *
 * @param erreur     première erreur rencontrée (comptage OU lignes)
 * @param total      `count` exact rendu par la base, ou `null`
 * @param lignes     lignes réellement ramenées pour l'affichage
 */
export function resumerListe({
  erreur,
  total,
  lignes,
  nom,
  navigable = false,
}: {
  erreur: unknown;
  total: number | null | undefined;
  lignes: readonly unknown[] | null | undefined;
  nom: NomListe;
  /**
   * L'ecran offre-t-il une navigation vers les lignes hors fenetre ?
   *
   * Quand OUI, la troncature n'est plus annoncee ici : les commandes de
   * pagination disent la position exacte (« devis 1 a 1 000 sur 1 240 »), et
   * repeter l'information dans l'en-tete la rendrait bavarde.
   *
   * Quand NON, la phrase reste indispensable : une liste tronquee sans moyen
   * d'aller plus loin ET sans le dire est exactement le defaut d'origine.
   */
  navigable?: boolean;
}): ResumeListe {
  // Une erreur n'est jamais un zéro : ne rien annoncer plutôt qu'annoncer faux.
  if (erreur) return { etat: "erreur" };

  // `count` absent sans erreur déclarée reste un total INCONNU, pas un total nul.
  // L'afficher comme « 0 » dirait à un artisan installé qu'il n'a rien.
  if (total === null || total === undefined) return { etat: "erreur" };

  if (total === 0) return { etat: "vide" };

  const affichees = lignes?.length ?? 0;
  const tronquee = affichees < total;
  const mot = total > 1 ? nom.pluriel : nom.singulier;

  const libelle =
    tronquee && !navigable
      ? `${formaterNombre(total)} ${mot} au total · les ${formaterNombre(affichees)} plus récents sont listés ci-dessous`
      : `${formaterNombre(total)} ${mot} au total`;

  return { etat: "pret", total, affichees, tronquee, libelle };
}
