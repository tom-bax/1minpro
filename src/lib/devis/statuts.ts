/**
 * Cycle de vie d'un devis — **source unique** des statuts.
 *
 * Avant ce module, les littéraux ("envoye", "accepte", …) étaient dispersés
 * dans les actions, pages et routes : une faute de frappe = un bug silencieux.
 * La facturation (roadmap P0) étendra ce cycle (facture d'acompte sur
 * acceptation, situations, solde) — c'est ici qu'elle se branchera.
 *
 *   brouillon ──▶ envoye ──▶ accepte   (terminal — déclenchera la facturation)
 *                    │
 *                    └─────▶ refuse    (terminal)
 */

export const DEVIS_STATUTS = ["brouillon", "envoye", "accepte", "refuse"] as const;

export type DevisStatut = (typeof DEVIS_STATUTS)[number];

/** Accès nommé aux statuts (évite les littéraux en dur dans le code appelant). */
export const STATUT = {
  BROUILLON: "brouillon",
  ENVOYE: "envoye",
  ACCEPTE: "accepte",
  REFUSE: "refuse",
} as const satisfies Record<string, DevisStatut>;

/** Transitions autorisées — toute autre écriture de statut est un bug. */
const TRANSITIONS: Record<DevisStatut, readonly DevisStatut[]> = {
  brouillon: [STATUT.ENVOYE],
  envoye: [STATUT.ACCEPTE, STATUT.REFUSE],
  accepte: [],
  refuse: [],
};

/** Un devis dans ce statut est-il figé (plus modifiable ni relançable) ? */
export function isStatutFinal(s: string | null | undefined): boolean {
  return s === STATUT.ACCEPTE || s === STATUT.REFUSE;
}

/** La transition `from → to` est-elle légale dans le cycle de vie ? */
export function canTransition(from: string | null | undefined, to: DevisStatut): boolean {
  if (!from || !DEVIS_STATUTS.includes(from as DevisStatut)) return false;
  return TRANSITIONS[from as DevisStatut].includes(to);
}
