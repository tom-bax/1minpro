import { describe, it, expect } from "vitest";
import { STATUT, isStatutFinal, canTransition } from "./statuts";

describe("cycle de vie des statuts de devis", () => {
  it("identifie les statuts terminaux", () => {
    expect(isStatutFinal(STATUT.ACCEPTE)).toBe(true);
    expect(isStatutFinal(STATUT.REFUSE)).toBe(true);
    expect(isStatutFinal(STATUT.BROUILLON)).toBe(false);
    expect(isStatutFinal(STATUT.ENVOYE)).toBe(false);
    expect(isStatutFinal(null)).toBe(false);
  });

  it("autorise les transitions légales", () => {
    expect(canTransition(STATUT.BROUILLON, STATUT.ENVOYE)).toBe(true);
    expect(canTransition(STATUT.ENVOYE, STATUT.ACCEPTE)).toBe(true);
    expect(canTransition(STATUT.ENVOYE, STATUT.REFUSE)).toBe(true);
  });

  it("interdit les transitions illégales", () => {
    // Un devis accepté/refusé est figé.
    expect(canTransition(STATUT.ACCEPTE, STATUT.ENVOYE)).toBe(false);
    expect(canTransition(STATUT.REFUSE, STATUT.ENVOYE)).toBe(false);
    // Pas d'acceptation sans envoi préalable.
    expect(canTransition(STATUT.BROUILLON, STATUT.ACCEPTE)).toBe(false);
    // Entrées invalides.
    expect(canTransition(null, STATUT.ENVOYE)).toBe(false);
    expect(canTransition("inconnu", STATUT.ENVOYE)).toBe(false);
  });
});
