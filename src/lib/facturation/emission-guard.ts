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
}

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
  | "solde_deja_emis";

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
}): EmissionDecision {
  const { type, devisStatut, acomptePct } = params;
  const factures = params.facturesExistantes ?? [];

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
