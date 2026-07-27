import { describe, expect, it } from "vitest";
import { decideCatalogue } from "./catalogue-readiness";

const lu = (n: number) => ({
  rows: Array.from({ length: n }, (_, i) => i),
  error: null,
  truncated: false,
});

describe("decideCatalogue — le garde-fou du wedge « TES prix »", () => {
  it("chiffre sur les prix de l'artisan quand le catalogue est lu et fourni", () => {
    expect(decideCatalogue(lu(1))).toBe("calibre");
    expect(decideCatalogue(lu(250))).toBe("calibre");
  });

  it("accepte les prix de marché sur un catalogue RÉELLEMENT vide", () => {
    // Compte neuf : c'est un choix produit assumé, pas un accident.
    expect(decideCatalogue(lu(0))).toBe("prix_marche");
  });

  // LE défaut corrigé : sans distinction, une lecture en échec donnait un tableau
  // vide, donc le prompt générique — un devis chiffré sur des tarifs qui ne sont
  // pas ceux de l'artisan, impossible à distinguer d'un devis calibré.
  it("refuse de générer quand le catalogue est illisible", () => {
    expect(decideCatalogue({ rows: [], error: { message: "réseau" }, truncated: false })).toBe("refus");
    expect(decideCatalogue({ rows: [1, 2], error: { message: "réseau" }, truncated: false })).toBe("refus");
  });

  it("refuse aussi une lecture partielle", () => {
    // Des prestations manquantes seraient chiffrées hors catalogue, en silence.
    expect(decideCatalogue({ rows: [1, 2, 3], error: null, truncated: true })).toBe("refus");
  });

  it("ne confond jamais « vide » et « illisible »", () => {
    const vide = decideCatalogue({ rows: [], error: null, truncated: false });
    const illisible = decideCatalogue({ rows: [], error: new Error("boom"), truncated: false });
    expect(vide).not.toBe(illisible);
  });
});
