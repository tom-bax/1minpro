import { isShareValid } from "./share";
import { STATUT } from "./statuts";

/**
 * Logique de relance automatique des devis — **pure et testable** (aucune
 * dépendance réseau ni DB). Décide *qui* relancer et *quand*, la route cron
 * `/api/cron/relances` se contentant d'appliquer ces décisions.
 */

/** Délai minimal (jours) entre l'envoi (ou la dernière relance) et la suivante. */
export const RELANCE_DELAI_JOURS = 4;

/** Nombre maximum de relances automatiques par devis. */
export const RELANCE_MAX = 2;

const MS_PAR_JOUR = 1000 * 60 * 60 * 24;

/** Champs d'un devis nécessaires à la décision de relance. */
export interface RelanceCandidate {
  statut: string | null;
  envoye_le: string | null;
  /**
   * Jeton de partage. `null` = lien COUPÉ par l'artisan (destinataire erroné).
   * Relancer alors enverrait un rappel vers une page qui refuse l'accès.
   */
  share_token?: string | null;
  share_expires_at: string | null;
  relances_count: number | null;
  derniere_relance_le: string | null;
}

/**
 * Ce devis doit-il être relancé maintenant ?
 *
 * Conditions cumulatives :
 *  - statut « envoye » (jamais un devis accepté, refusé ou en brouillon) ;
 *  - date d'envoi connue ;
 *  - lien de partage non expiré (inutile de relancer un lien mort) ;
 *  - plafond de relances non atteint ;
 *  - délai écoulé depuis l'envoi OU la dernière relance.
 */
export function shouldRelance(d: RelanceCandidate, now: Date = new Date()): boolean {
  if (d.statut !== STATUT.ENVOYE) return false;
  if (!d.envoye_le) return false;
  // Lien coupé : le pré-filtre SQL du cron l'exclut déjà, mais la règle ne doit
  // pas dépendre d'une clause de requête qu'un futur ajustement pourrait
  // relâcher. Sans ce contrôle, `isShareValid(null)` rend `true` — « jamais
  // d'expiration » — et un devis révoqué redeviendrait relançable.
  if (d.share_token === null) return false;
  if ((d.relances_count ?? 0) >= RELANCE_MAX) return false;
  if (!isShareValid(d.share_expires_at, now)) return false;

  const refStr = d.derniere_relance_le ?? d.envoye_le;
  const ref = new Date(refStr).getTime();
  if (Number.isNaN(ref)) return false;

  const joursEcoules = (now.getTime() - ref) / MS_PAR_JOUR;
  return joursEcoules >= RELANCE_DELAI_JOURS;
}

/**
 * Date avant laquelle un envoi (ou une relance) rend le devis relançable.
 *
 * Sert au pré-filtre SQL du cron, qui DOIT dériver du même délai que
 * `shouldRelance` : un pré-filtre plus large laisserait des devis non éligibles
 * occuper la fenêtre de lecture au détriment de devis réellement dus ; un
 * pré-filtre plus strict en écarterait qui le sont.
 */
export function seuilRelanceIso(now: Date = new Date()): string {
  return new Date(now.getTime() - RELANCE_DELAI_JOURS * MS_PAR_JOUR).toISOString();
}

/** Filtre une liste de devis pour ne garder que ceux à relancer maintenant. */
export function selectDevisToRelance<T extends RelanceCandidate>(
  list: T[],
  now: Date = new Date()
): T[] {
  return list.filter((d) => shouldRelance(d, now));
}
