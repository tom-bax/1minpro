import { describe, it, expect } from "vitest";
import { FACTURE_STATUT, isFactureFigee, canTransitionFacture } from "./statuts";
import { formatFactureNumero } from "./numerotation";

describe("cycle de vie facture", () => {
  it("identifie les factures figées", () => {
    expect(isFactureFigee(FACTURE_STATUT.BROUILLON)).toBe(false);
    expect(isFactureFigee(FACTURE_STATUT.EMISE)).toBe(true);
    expect(isFactureFigee(FACTURE_STATUT.PAYEE)).toBe(true);
    expect(isFactureFigee(FACTURE_STATUT.ANNULEE)).toBe(true);
  });

  it("autorise les transitions légales", () => {
    expect(canTransitionFacture(FACTURE_STATUT.BROUILLON, FACTURE_STATUT.EMISE)).toBe(true);
    expect(canTransitionFacture(FACTURE_STATUT.EMISE, FACTURE_STATUT.PAYEE)).toBe(true);
    expect(canTransitionFacture(FACTURE_STATUT.EMISE, FACTURE_STATUT.ANNULEE)).toBe(true);
  });

  it("interdit les transitions illégales", () => {
    expect(canTransitionFacture(FACTURE_STATUT.EMISE, FACTURE_STATUT.BROUILLON)).toBe(false);
    expect(canTransitionFacture(FACTURE_STATUT.ANNULEE, FACTURE_STATUT.EMISE)).toBe(false);
    expect(canTransitionFacture(null, FACTURE_STATUT.EMISE)).toBe(false);
  });
});

describe("formatFactureNumero", () => {
  it("formate avec séquence sur 4 chiffres", () => {
    expect(formatFactureNumero(2026, 1)).toBe("FAC-2026-0001");
    expect(formatFactureNumero(2026, 42)).toBe("FAC-2026-0042");
    expect(formatFactureNumero(2026, 12345)).toBe("FAC-2026-12345");
  });
});
