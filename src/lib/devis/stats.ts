import { STATUT } from "@/lib/devis/statuts";

/**
 * Statistiques commerciales de l'artisan — les 4 chiffres qui disent si l'activité
 * tourne : CA signé, taux d'acceptation, panier moyen, délai de réponse.
 *
 * `computeDevisStats` est **pure** (comme `computeTotals`) → testable sans I/O.
 * Elle prend les colonnes brutes de `devis` et ne dépend d'aucun accès réseau ;
 * la page (Server Component) fournit les lignes et formate les valeurs.
 *
 * Conventions :
 *   • « CA » = chiffre d'affaires **HT** (convention FR) → `total_ht`.
 *   • « Envoyés » = devis ayant quitté le brouillon (envoye | accepte | refuse).
 *   • « Décidés » = devis ayant reçu une réponse (accepte | refuse).
 */

export type DevisStatRow = {
  statut: string | null;
  total_ht: number | null;
  total_ttc: number | null;
  envoye_le: string | null;
  accepte_le: string | null;
  refuse_le: string | null;
};

export type DevisStats = {
  /** Nombre total de devis (tous statuts). */
  nbDevis: number;
  /** Devis acceptés. */
  nbAcceptes: number;
  /** Devis effectivement envoyés (envoye + accepte + refuse). */
  nbEnvoyes: number;
  /** Chiffre d'affaires HT des devis acceptés. */
  caSigneHt: number;
  /** Panier moyen HT d'un devis accepté (`null` si aucun accepté). */
  panierMoyenHt: number | null;
  /** Taux d'acceptation = acceptés / envoyés, dans [0,1] (`null` si rien d'envoyé). */
  tauxAcceptation: number | null;
  /** Délai de réponse moyen en jours (envoi → décision) (`null` si aucun décidé daté). */
  delaiReponseMoyenJours: number | null;
};

const MS_PAR_JOUR = 86_400_000;

/** Convertit un timestamp ISO en millisecondes, ou `null` si absent/invalide. */
function toMs(iso: string | null): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
}

export function computeDevisStats(rows: readonly DevisStatRow[]): DevisStats {
  let nbAcceptes = 0;
  let nbEnvoyes = 0;
  let caSigneHt = 0;

  let sommeDelais = 0;
  let nbDelais = 0;

  for (const r of rows) {
    const estAccepte = r.statut === STATUT.ACCEPTE;
    const estRefuse = r.statut === STATUT.REFUSE;
    const estEnvoye = r.statut === STATUT.ENVOYE;

    if (estEnvoye || estAccepte || estRefuse) nbEnvoyes += 1;

    if (estAccepte) {
      nbAcceptes += 1;
      caSigneHt += r.total_ht ?? 0;
    }

    // Délai de réponse : de l'envoi à la décision (acceptation ou refus).
    if (estAccepte || estRefuse) {
      const envoi = toMs(r.envoye_le);
      const decision = toMs(estAccepte ? r.accepte_le : r.refuse_le);
      if (envoi !== null && decision !== null && decision >= envoi) {
        sommeDelais += (decision - envoi) / MS_PAR_JOUR;
        nbDelais += 1;
      }
    }
  }

  return {
    nbDevis: rows.length,
    nbAcceptes,
    nbEnvoyes,
    caSigneHt,
    panierMoyenHt: nbAcceptes > 0 ? caSigneHt / nbAcceptes : null,
    tauxAcceptation: nbEnvoyes > 0 ? nbAcceptes / nbEnvoyes : null,
    delaiReponseMoyenJours: nbDelais > 0 ? sommeDelais / nbDelais : null,
  };
}
