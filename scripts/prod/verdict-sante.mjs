/**
 * Santé des dépendances RÉELLEMENT servies en production — **pur et testable**.
 *
 * POURQUOI CE MODULE EXISTE. Le 2026-08-25, `https://1minpro.com` répondait 200
 * sur toutes ses pages, avec un déploiement `READY` et zéro erreur runtime — et
 * le produit était **inutilisable** : l'URL Supabase servie par le bundle,
 * `irzihylsnarurafaqrwx.supabase.co`, ne résolvait plus (NXDOMAIN sur trois
 * résolveurs indépendants). Aucune connexion possible, aucun devis lisible.
 *
 * Rien ne l'aurait dit. Les pages se rendent, le déploiement est vert, les
 * erreurs applicatives sont soigneusement traduites en messages rassurants —
 * « Devis momentanément indisponible » — et c'est précisément ce soin qui rend
 * la panne silencieuse : le produit a l'air poli plutôt que cassé.
 *
 * On vérifie donc ce que le NAVIGATEUR utilise, pas ce que la configuration
 * prétend : l'URL est extraite du bundle public.
 */

export const SANTE = {
  OK: "ok",
  /**
   * Le nom d'hôte ne résout pas. Sur un projet Supabase gratuit, la cause de
   * loin la plus probable est une MISE EN PAUSE — pas une suppression.
   * Voir le commentaire du verdict, plus bas : la confusion a déjà coûté cher.
   */
  INEXISTANT: "inexistant",
  /** L'hôte existe mais ne répond pas correctement. */
  INJOIGNABLE: "injoignable",
  /** L'URL n'a pas pu être trouvée dans le bundle. */
  INTROUVABLE: "introuvable",
};

/**
 * @param {object} p
 * @param {string|null} p.url        URL extraite du bundle, `null` si absente.
 * @param {boolean} p.resout         Le nom d'hôte résout-il ?
 * @param {number} p.code            Code HTTP obtenu (0 = pas de réponse).
 */
export function verdictDependance({ url, resout, code }) {
  if (!url) {
    return {
      sante: SANTE.INTROUVABLE,
      detail: "aucune URL Supabase trouvée dans le bundle servi en production",
    };
  }
  /**
   * ⚠️ NE PAS LIRE « ne résout pas » COMME « supprimé ». La formulation
   * précédente — « n'existe plus » — a fait conclure à une suppression, et cette
   * conclusion a tenu PLUSIEURS JOURS avant qu'on découvre que le projet était
   * simplement en pause. `supabase projects list` ne montrait pas le projet
   * endormi, et cette absence a été prise pour une preuve.
   *
   * Le plan gratuit endort un projet après environ une semaine sans trafic. Son
   * nom d'hôte cesse alors de résoudre : de l'extérieur, c'est indiscernable
   * d'une suppression. La pause est de loin le cas le plus fréquent, et elle se
   * défait en un clic ; la suppression, elle, n'arrive pas toute seule.
   *
   * Constaté deux fois : le 2026-09-06 et le 2026-10-06, 26 jours après la
   * session précédente.
   */
  if (!resout) {
    return {
      sante: SANTE.INEXISTANT,
      detail: `${hote(url)} ne résout pas — projet EN PAUSE (le plus probable) ou supprimé`,
    };
  }
  // 401 est la réponse NORMALE de PostgREST sans clé : l'hôte est vivant.
  // L'exiger « 200 » ferait échouer une base en parfaite santé.
  if (code === 0) {
    return { sante: SANTE.INJOIGNABLE, detail: `${hote(url)} ne répond pas` };
  }
  if (code >= 500) {
    return { sante: SANTE.INJOIGNABLE, detail: `${hote(url)} répond ${code}` };
  }
  return { sante: SANTE.OK, detail: `${hote(url)} répond (${code})` };
}

/**
 * La table `devis` est-elle lisible par le rôle `anon` ?
 *
 * C'est la preuve de bout en bout décrite dans `docs/SECURITE-RLS.md`. La clé
 * `anon` est **publique par conception** — elle part dans le bundle — donc tout
 * ce qu'elle peut lire est lisible par n'importe qui.
 *
 * `indetermine` quand la base ne répond pas : ne JAMAIS conclure « fermé » d'un
 * silence, ce serait exactement l'erreur que ce dépôt corrige partout ailleurs.
 */
export function verdictFuiteAnon({ code, lignes }) {
  if (code === 0 || code >= 500) {
    return { fuite: "indetermine", detail: "base injoignable : la fuite ne peut pas être infirmée" };
  }
  // 401/403 : le rôle anon n'a même pas le droit d'interroger la table.
  if (code === 401 || code === 403) {
    return { fuite: "ferme", detail: `lecture refusée au rôle anon (${code})` };
  }
  if (code === 200 && lignes > 0) {
    return {
      fuite: "ouverte",
      detail: `${lignes} ligne(s) de devis lisibles SANS authentification`,
    };
  }
  if (code === 200) {
    return { fuite: "ferme", detail: "aucune ligne renvoyée au rôle anon" };
  }
  return { fuite: "indetermine", detail: `réponse inattendue (${code})` };
}

function hote(url) {
  return String(url).replace(/^https?:\/\//, "").replace(/\/.*$/, "");
}

/**
 * Tables qui portent des données d'artisan ou de son client final.
 *
 * Sonder la seule table `devis` laisserait passer une policy trop permissive
 * ailleurs — `clients` porte les coordonnées du client final, `profiles` celles
 * de l'artisan. La question « est-ce étanche ? » ne se pose pas table par table.
 */
export const TABLES_SENSIBLES = [
  "devis", "profiles", "clients", "factures", "devis_versions",
  "prestations_catalogue", "materiaux", "prix_observations", "agent_runs",
];

/**
 * Verdict d'ensemble à partir d'une sonde par table — **pur**.
 *
 * Une seule table qui fuit suffit à dire que la base fuit. À l'inverse, un seul
 * silence suffit à empêcher de conclure « fermé » : on ne compense pas une
 * mesure manquante par neuf mesures réussies.
 */
export function agregerFuites(parTable) {
  const entrees = Object.entries(parTable ?? {});
  if (entrees.length === 0) {
    return { fuite: "indetermine", detail: "aucune table sondée" };
  }
  const ouvertes = entrees.filter(([, v]) => v.fuite === "ouverte").map(([t]) => t);
  if (ouvertes.length > 0) {
    return {
      fuite: "ouverte",
      detail: `lisible SANS authentification : ${ouvertes.join(", ")}`,
    };
  }
  const inconnues = entrees.filter(([, v]) => v.fuite === "indetermine").map(([t]) => t);
  if (inconnues.length > 0) {
    return {
      fuite: "indetermine",
      detail: `verdict impossible sur : ${inconnues.join(", ")}`,
    };
  }
  return { fuite: "ferme", detail: `${entrees.length} tables sensibles, aucune lisible` };
}
