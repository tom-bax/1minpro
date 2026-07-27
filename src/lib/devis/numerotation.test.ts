import { describe, expect, it } from "vitest";
import { formatDevisNumero, nextDevisSequence } from "./numerotation";

describe("formatDevisNumero", () => {
  it("formate sur 3 chiffres", () => {
    expect(formatDevisNumero(2026, 1)).toBe("DEV-2026-001");
    expect(formatDevisNumero(2026, 42)).toBe("DEV-2026-042");
  });

  it("ne tronque pas au-delà de 999", () => {
    expect(formatDevisNumero(2026, 1234)).toBe("DEV-2026-1234");
  });
});

describe("nextDevisSequence — un compteur illisible ne numérote pas", () => {
  it("incrémente un compteur lu", () => {
    expect(nextDevisSequence(0, null)).toBe(1);
    expect(nextDevisSequence(7, null)).toBe(8);
  });

  // LE défaut corrigé : `count` null traité comme 0 renvoyait la séquence 1,
  // donc DEV-AAAA-001 en double sur un document envoyé au client — et
  // `devis.numero` n'a aucun index unique pour rattraper le coup.
  it("refuse de numéroter quand le compteur n'a pas pu être lu", () => {
    expect(nextDevisSequence(null, null)).toBeNull();
    expect(nextDevisSequence(undefined, null)).toBeNull();
    expect(nextDevisSequence(5, { message: "réseau" })).toBeNull();
    expect(nextDevisSequence(null, { message: "réseau" })).toBeNull();
  });

  it("refuse un compteur aberrant", () => {
    expect(nextDevisSequence(-1, null)).toBeNull();
    expect(nextDevisSequence(Number.NaN, null)).toBeNull();
    expect(nextDevisSequence(Number.POSITIVE_INFINITY, null)).toBeNull();
  });
});
