import { FACTURE_STATUT } from "./statuts";
import { STATUT as DEVIS_STATUT } from "@/lib/devis/statuts";

/**
 * Garde-fou **pur** de l'émission d'une facture depuis un devis.
 *
 * Extrait de `emettreFacture` pour rendre testables des règles **comptables**
 * qui, non respectées, facturent le client en trop :
 *   - un **seul solde** par devis (un 2ᵉ solde re-facturerait l'intégralité) ;
 *   - le cumul des **acomptes** ne peut pas dépasser 100 % du devis ;
 *   - on ne facture qu'un devis **accepté**.
 *
 * Les factures **annulées** (avoir émis) ne comptent pas : elles sont neutralisées
 * comptablement et le montant doit pouvoir être refacturé.
 */

export type FactureType = "acompte" | "solde";

/** Vue minimale d'une facture déjà émise sur le devis. */
export interface FactureExistante {
  type: string;
  statut: string;
  acompte_pct?: number | null;
  /** Date de création ISO — sert à repérer une double soumission. */
  created_at?: string | null;
}

/**
 * Fenêtre pendant laquelle une facture strictement identique est considérée
 * comme une **double soumission** et non comme une seconde facture voulue.
 *
 * Le bouton est déjà désactivé pendant l'envoi côté client, mais cela ne couvre
 * pas la course : deux clics très rapprochés (écran tactile, appareil lent)
 * peuvent lire la base avant que le premier n'ait inséré. Pour un acompte, les
 * deux passeraient le plafond de 100 % et le client serait facturé deux fois.
 */
export const DOUBLE_SUBMIT_WINDOW_MS = 10_000;

export type EmissionDecision =
  // Union discriminée sur `type` : sur un acompte autorisé, `acomptePct` est
  // garanti `number` par le typage — l'appelant n'a aucune assertion à faire.
  | { ok: true; type: "acompte"; acomptePct: number }
  | { ok: true; type: "solde"; acomptePct: null }
  | { ok: false; error: string; code: EmissionRefus };

export type EmissionRefus =
  | "devis_non_accepte"
  | "acompte_pct_invalide"
  | "acompte_cumul_depasse"
  | "solde_deja_emis"
  | "double_soumission";

/** Une facture annulée ne compte plus dans les cumuls. */
function estActive(f: FactureExistante): boolean {
  return f.statut !== FACTURE_STATUT.ANNULEE;
}

/** Somme des pourcentages d'acompte déjà facturés (hors annulés). */
export function cumulAcomptesPct(factures: readonly FactureExistante[]): number {
  return factures
    .filter((f) => estActive(f) && f.type === "acompte")
    .reduce((s, f) => s + (Number(f.acompte_pct) || 0), 0);
}

/** Un solde actif existe-t-il déjà sur ce devis ? */
export function aDejaUnSolde(factures: readonly FactureExistante[]): boolean {
  return factures.some((f) => estActive(f) && f.type === "solde");
}

/**
 * Une facture **strictement identique** vient-elle d'être émise ?
 *
 * Filet contre la double soumission : deux clics rapprochés sur « Émettre »
 * peuvent lire la base avant que le premier n'ait inséré. Deux acomptes de 30 %
 * passeraient alors le plafond de 100 % — et le client serait facturé deux fois.
 * L'unicité du solde est déjà couverte ailleurs ; ici on borne les acomptes.
 */
export function estDoubleSoumission(
  factures: readonly FactureExistante[],
  type: FactureType,
  acomptePct: number | null,
  now: Date
): boolean {
  const seuil = now.getTime() - DOUBLE_SUBMIT_WINDOW_MS;
  return factures.some((f) => {
    if (!estActive(f) || f.type !== type) return false;
    if (type === "acompte" && Number(f.acompte_pct) !== acomptePct) return false;
    if (!f.created_at) return false;
    const t = Date.parse(f.created_at);
    return !Number.isNaN(t) && t >= seuil && t <= now.getTime();
  });
}

/**
 * Décide si une facture peut être émise, et sous quelle forme.
 *
 * @returns `ok:true` (type + pourcentage normalisé) ou `ok:false` avec un message
 *          destiné à l'artisan et un `code` machine-lisible.
 */
export function assessFactureEmission(params: {
  type: FactureType;
  devisStatut: string | null | undefined;
  acomptePct?: number | null;
  facturesExistantes?: readonly FactureExistante[];
  /** Instant de référence — injectable pour les tests. */
  now?: Date;
}): EmissionDecision {
  const { type, devisStatut, acomptePct } = params;
  const factures = params.facturesExistantes ?? [];
  const now = params.now ?? new Date();

  if (devisStatut !== DEVIS_STATUT.ACCEPTE) {
    return {
      ok: false,
      error: "Le devis doit être accepté par le client avant d'être facturé.",
      code: "devis_non_accepte",
    };
  }

  if (type === "acompte") {
    const pct = Number(acomptePct);
    if (!Number.isFinite(pct) || pct < 1 || pct > 100) {
      return {
        ok: false,
        error: "Le pourcentage d'acompte doit être compris entre 1 et 100.",
        code: "acompte_pct_invalide",
      };
    }

    const dejaFacture = cumulAcomptesPct(factures);
    const cumul = dejaFacture + pct;
    // Tolérance d'arrondi : 100,004 % reste acceptable, 100,01 % non.
    if (cumul > 100.005) {
      const restant = Math.max(0, Math.round((100 - dejaFacture) * 100) / 100);
      return {
        ok: false,
        error:
          restant === 0
            ? "Les acomptes couvrent déjà 100 % de ce devis. Émets la facture de solde."
            : `Acomptes déjà facturés : ${dejaFacture} %. Tu ne peux pas dépasser 100 % (reste ${restant} %).`,
        code: "acompte_cumul_depasse",
      };
    }

    if (estDoubleSoumission(factures, "acompte", pct, now)) {
      return {
        ok: false,
        error:
          "Une facture d'acompte identique vient d'être émise. Vérifie la liste de tes factures avant d'en créer une autre.",
        code: "double_soumission",
      };
    }

    return { ok: true, type: "acompte", acomptePct: pct };
  }

  if (aDejaUnSolde(factures)) {
    return {
      ok: false,
      error:
        "Une facture de solde existe déjà pour ce devis. Annule-la par un avoir avant d'en émettre une nouvelle.",
      code: "solde_deja_emis",
    };
  }

  return { ok: true, type: "solde", acomptePct: null };
}
