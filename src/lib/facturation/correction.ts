import { FACTURE_STATUT } from "./statuts";

/**
 * Une facture peut-elle être corrigée par un avoir ? Règle **pure**.
 *
 * Une facture émise ne se supprime pas et ne se modifie pas : la seule
 * correction admise est un avoir, qui reprend ses montants pour les annuler et
 * reçoit son propre numéro de séquence.
 *
 * Deux exclusions, et aucune n'est cosmétique :
 *  - un **brouillon** n'a pas d'existence comptable : il n'y a rien à annuler,
 *    et lui opposer un avoir consommerait un numéro de séquence pour rien ;
 *  - un **avoir** ne s'annule pas par un autre avoir : la correction d'une
 *    correction est une nouvelle facture, pas un second contre-passage.
 *
 * Une facture déjà **annulée** l'est par construction — `creerAvoir` la refuse
 * aussi côté serveur. La règle est répétée ici pour que le bouton n'apparaisse
 * pas : proposer un geste que le serveur refusera est une promesse non tenue.
 */
export function peutEtreCorrigee(type: string, statut: string): boolean {
  if (type === "avoir") return false;
  return statut === FACTURE_STATUT.EMISE || statut === FACTURE_STATUT.PAYEE;
}
