import { describe, expect, it } from "vitest";
import { formatDevisNumero, nextDevisSequence, interpretRpcNumero } from "./numerotation";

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

describe("interpretRpcNumero — trois issues, jamais un numéro deviné", () => {
  it("prend le numéro atomique quand la fonction répond", () => {
    expect(interpretRpcNumero("DEV-2026-042", null)).toEqual({
      kind: "numero",
      numero: "DEV-2026-042",
    });
  });

  it("nettoie les espaces autour du numéro", () => {
    expect(interpretRpcNumero("  DEV-2026-007  ", null)).toEqual({
      kind: "numero",
      numero: "DEV-2026-007",
    });
  });

  // Le produit ne doit pas cesser de fonctionner parce qu'une migration attend.
  it("retombe sur le comptage applicatif quand la fonction n'existe pas encore", () => {
    expect(interpretRpcNumero(null, { code: "PGRST202" })).toEqual({ kind: "repli" });
    expect(interpretRpcNumero(null, { code: "42883" })).toEqual({ kind: "repli" });
  });

  it("reconnaît la fonction absente même sans code exploitable", () => {
    const variantes = [
      "Could not find the function public.next_devis_numero in the schema cache",
      'function public.next_devis_numero(p_artisan => uuid) does not exist',
      "Searched for next_devis_numero but nothing in the schema cache matched",
    ];
    for (const message of variantes) {
      expect(interpretRpcNumero(null, { message })).toEqual({ kind: "repli" });
    }
  });

  // Une vraie panne ne doit PAS glisser vers le repli : le comptage applicatif
  // échouerait de la même façon, et on numéroterait au jugé.
  it("refuse sur une panne réelle plutôt que de replier", () => {
    expect(interpretRpcNumero(null, { code: "57014", message: "canceling statement" }))
      .toEqual({ kind: "refus" });
    expect(interpretRpcNumero(null, { message: "fetch failed" })).toEqual({ kind: "refus" });
    expect(interpretRpcNumero(null, { code: "42501", message: "permission denied" }))
      .toEqual({ kind: "refus" });
  });

  it("refuse aussi une réponse vide sans erreur", () => {
    // La fonction existe, elle a répondu, mais rien d'exploitable.
    expect(interpretRpcNumero(null, null)).toEqual({ kind: "refus" });
    expect(interpretRpcNumero("", null)).toEqual({ kind: "refus" });
    expect(interpretRpcNumero("   ", null)).toEqual({ kind: "refus" });
    expect(interpretRpcNumero(42, null)).toEqual({ kind: "refus" });
  });

  it("ne confond pas l'absence d'une AUTRE fonction avec la nôtre", () => {
    expect(
      interpretRpcNumero(null, {
        message: "Could not find the function public.next_facture_numero in the schema cache",
      })
    ).toEqual({ kind: "refus" });
  });
});
