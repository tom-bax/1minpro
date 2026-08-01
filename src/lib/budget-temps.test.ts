import { describe, it, expect } from "vitest";
import { peutContinuer, tempsRestant, MARGE_COUPURE_MS } from "@/lib/budget-temps";

const MAX = 60; // secondes, comme la route de relance

describe("tempsRestant", () => {
  it("retire la marge de coupure du budget affiché", () => {
    expect(tempsRestant(0, 0, MAX)).toBe(60_000 - MARGE_COUPURE_MS);
  });

  it("décroît du temps réellement écoulé", () => {
    expect(tempsRestant(1_000, 21_000, MAX)).toBe(60_000 - MARGE_COUPURE_MS - 20_000);
  });

  it("ne descend jamais sous zéro, même très en retard", () => {
    expect(tempsRestant(0, 10 * 60_000, MAX)).toBe(0);
  });

  it("rend un budget nul quand la marge dépasse la durée permise", () => {
    // Cas d'une route à faible maxDuration : mieux vaut ne rien commencer que
    // d'être coupé entre l'envoi d'un email et son enregistrement.
    expect(tempsRestant(0, 0, 5)).toBe(0);
  });
});

describe("peutContinuer", () => {
  it("autorise une itération tant que la marge est intacte", () => {
    expect(peutContinuer(0, 0, MAX)).toBe(true);
    expect(peutContinuer(0, 49_000, MAX)).toBe(true);
  });

  it("s'arrête AVANT la coupure, pas au moment de la coupure", () => {
    // À 50 s sur 60, il ne reste qu'une marge : on ne lance pas d'itération de
    // plus. La coupure Vercel à 60 s ne doit jamais surprendre la boucle.
    expect(peutContinuer(0, 50_000, MAX)).toBe(false);
    expect(peutContinuer(0, 59_999, MAX)).toBe(false);
  });

  it("respecte une marge explicite", () => {
    expect(peutContinuer(0, 55_000, MAX, 1_000)).toBe(true);
    expect(peutContinuer(0, 59_500, MAX, 1_000)).toBe(false);
  });
});
