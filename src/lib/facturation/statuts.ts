import type { FactureStatut } from "./types";

/**
 * Cycle de vie d'une facture — miroir de `lib/devis/statuts.ts`.
 *
 *   brouillon ──▶ emise ──▶ payee
 *                   │
 *                   └─────▶ annulee   (via émission d'un avoir)
 *
 * Une facture `emise`/`payee`/`annulee` est immuable (garanti aussi par trigger DB).
 */

export const FACTURE_STATUT = {
  BROUILLON: "brouillon",
  EMISE: "emise",
  PAYEE: "payee",
  ANNULEE: "annulee",
} as const satisfies Record<string, FactureStatut>;

const TRANSITIONS: Record<FactureStatut, readonly FactureStatut[]> = {
  brouillon: [FACTURE_STATUT.EMISE],
  emise: [FACTURE_STATUT.PAYEE, FACTURE_STATUT.ANNULEE],
  payee: [FACTURE_STATUT.ANNULEE], // remboursement / avoir
  annulee: [],
};

/** La facture est-elle figée (émise ou au-delà) ? */
export function isFactureFigee(s: string | null | undefined): boolean {
  return s === FACTURE_STATUT.EMISE || s === FACTURE_STATUT.PAYEE || s === FACTURE_STATUT.ANNULEE;
}

/** La transition `from → to` est-elle légale ? */
export function canTransitionFacture(from: string | null | undefined, to: FactureStatut): boolean {
  if (!from || !(from in TRANSITIONS)) return false;
  return TRANSITIONS[from as FactureStatut].includes(to);
}
