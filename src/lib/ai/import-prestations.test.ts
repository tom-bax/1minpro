import { describe, it, expect } from "vitest";
import {
  ParsedPrestationsSchema,
  ParsedPrestationSchema,
  buildImportPrestationsSystemPrompt,
  parsePriceFr,
  normalizeUnite,
  resolveImportedPrestations,
  messagePertesImport,
  MAX_IMPORT_PRESTATIONS,
} from "@/lib/ai/import-prestations";

describe("normalizeUnite", () => {
  it("normalise les variantes vers le barème", () => {
    expect(normalizeUnite("m2")).toBe("m²");
    expect(normalizeUnite("M²")).toBe("m²");
    expect(normalizeUnite("mètre carré")).toBe("m²");
    expect(normalizeUnite("ML")).toBe("ml");
    expect(normalizeUnite("mètre linéaire")).toBe("ml");
    expect(normalizeUnite("m3")).toBe("m³");
    expect(normalizeUnite("Heure")).toBe("h");
    expect(normalizeUnite("ens")).toBe("forfait");
    expect(normalizeUnite("forfait")).toBe("forfait");
  });

  it("retombe sur « u » pour les pièces/unités et l'inconnu", () => {
    expect(normalizeUnite("pièce")).toBe("u");
    expect(normalizeUnite("unité")).toBe("u");
    expect(normalizeUnite("u")).toBe("u");
    expect(normalizeUnite("truc")).toBe("u");
    expect(normalizeUnite("")).toBe("u");
    expect(normalizeUnite(null)).toBe("u");
  });
});

describe("parsePriceFr", () => {
  it("parse les formats français courants", () => {
    expect(parsePriceFr("24,50 €/m²")).toBe(24.5);
    expect(parsePriceFr("35€HT")).toBe(35);
    expect(parsePriceFr("à partir de 30 €")).toBe(30);
    expect(parsePriceFr("24.50")).toBe(24.5);
    expect(parsePriceFr("150")).toBe(150);
  });

  it("gère les séparateurs de milliers", () => {
    expect(parsePriceFr("1 250,00 €")).toBe(1250);
    expect(parsePriceFr("1.250,50")).toBe(1250.5);
    expect(parsePriceFr("1.250")).toBe(1250);
  });

  it("n'extrait que le PREMIER nombre (unité à chiffre, fourchette)", () => {
    expect(parsePriceFr("24,50 €/m2")).toBe(24.5); // le « 2 » de m2 ne corrompt pas
    expect(parsePriceFr("24€/m3")).toBe(24);
    expect(parsePriceFr("de 35 à 45 €")).toBe(35); // fourchette → prix bas
    expect(parsePriceFr("35 à 45 €/m²")).toBe(35);
  });

  it("renvoie null sans nombre exploitable", () => {
    expect(parsePriceFr("sur devis")).toBeNull();
    expect(parsePriceFr("")).toBeNull();
    expect(parsePriceFr(null)).toBeNull();
    expect(parsePriceFr(undefined)).toBeNull();
  });
});

describe("ParsedPrestationSchema", () => {
  it("accepte une prestation complète", () => {
    const r = ParsedPrestationSchema.safeParse({
      nom: "Pose placo BA13 — 1 face",
      categorie: "Cloisons",
      unite: "m²",
      prix_mo_unitaire_ht: 24.5,
      temps_minutes_par_unite: 20,
    });
    expect(r.success).toBe(true);
  });

  it("accepte une prestation sans prix ni catégorie (champs optionnels)", () => {
    const r = ParsedPrestationSchema.safeParse({ nom: "Bande à joint", unite: "ml" });
    expect(r.success).toBe(true);
  });

  it("rejette une unité hors barème", () => {
    const r = ParsedPrestationSchema.safeParse({ nom: "X", unite: "mètre carré" });
    expect(r.success).toBe(false);
  });

  it("rejette un prix négatif", () => {
    const r = ParsedPrestationSchema.safeParse({
      nom: "X",
      unite: "u",
      prix_mo_unitaire_ht: -1,
    });
    expect(r.success).toBe(false);
  });

  it("rejette un nom vide", () => {
    const r = ParsedPrestationSchema.safeParse({ nom: "", unite: "u" });
    expect(r.success).toBe(false);
  });
});

describe("ParsedPrestationsSchema", () => {
  it("accepte une liste vide", () => {
    expect(ParsedPrestationsSchema.safeParse({ prestations: [] }).success).toBe(true);
  });

  it("rejette au-delà du plafond d'import", () => {
    const trop = Array.from({ length: MAX_IMPORT_PRESTATIONS + 1 }, () => ({
      nom: "P",
      unite: "u" as const,
    }));
    expect(ParsedPrestationsSchema.safeParse({ prestations: trop }).success).toBe(false);
  });
});

describe("buildImportPrestationsSystemPrompt", () => {
  it("insère le métier quand il est fourni", () => {
    expect(buildImportPrestationsSystemPrompt("plaquiste")).toContain("plaquiste");
  });

  it("reste valide sans métier", () => {
    const p = buildImportPrestationsSystemPrompt();
    expect(p).toContain("grille tarifaire");
    expect(p).not.toContain("undefined");
  });
});

describe("resolveImportedPrestations — pipeline complet (hors extraction modèle)", () => {
  it("résout prix + unité et ignore les lignes invalides", () => {
    const raw = [
      { nom: "Fourniture et pose placo BA13 — 1 face", categorie: "Cloisons", unite: "m2", prix_texte: "24,50 €/m²" },
      { nom: "Doublage placo + isolant", categorie: "Doublage", unite: "M²", prix_mo_unitaire_ht: 38 },
      { nom: "Bande à joint", categorie: "Finitions", unite: "ML", prix_texte: "6 €/ml" },
      { nom: "Pose faux plafond", unite: "pièce", prix_texte: "de 35 à 45 €" },
      { nom: "Étude sur mesure", unite: "forfait", prix_texte: "sur devis" },
      { nom: "", unite: "m²", prix_texte: "10 €" }, // nom vide → ignoré
      "pas un objet", // → ignoré
    ];
    const { prestations, dropped } = resolveImportedPrestations(raw);

    expect(dropped).toBe(2);
    expect(prestations).toHaveLength(5);
    expect(prestations[0]).toMatchObject({ unite: "m²", prix_mo_unitaire_ht: 24.5 });
    expect(prestations[1]).toMatchObject({ unite: "m²", prix_mo_unitaire_ht: 38 });
    expect(prestations[2]).toMatchObject({ unite: "ml", prix_mo_unitaire_ht: 6 });
    expect(prestations[3]).toMatchObject({ unite: "u", prix_mo_unitaire_ht: 35 }); // pièce→u, fourchette→bas
    expect(prestations[4].prix_mo_unitaire_ht).toBeNull(); // « sur devis » → null
  });

  it("plafonne à MAX_IMPORT_PRESTATIONS et COMPTE les lignes coupées", () => {
    const raw = Array.from({ length: MAX_IMPORT_PRESTATIONS + 5 }, (_, i) => ({
      nom: `P${i}`,
      unite: "u",
    }));
    const { prestations, dropped, tronques } = resolveImportedPrestations(raw);

    expect(prestations).toHaveLength(MAX_IMPORT_PRESTATIONS);
    // Le plafond n'est pas une invalidité : ces lignes-là étaient bonnes.
    expect(dropped).toBe(0);
    expect(tronques).toBe(5);
  });

  it("ne compte aucune troncature sous le plafond", () => {
    const { tronques } = resolveImportedPrestations([{ nom: "Cloison", unite: "m²" }]);
    expect(tronques).toBe(0);
  });

  it("distingue lignes coupées et lignes invalides quand les deux surviennent", () => {
    const raw = [
      ...Array.from({ length: MAX_IMPORT_PRESTATIONS }, (_, i) => ({ nom: `P${i}`, unite: "u" })),
      { nom: "", unite: "u" }, // invalide, MAIS au-delà du plafond → compté comme tronqué
    ];
    // Le plafond s'applique AVANT la validation : la ligne vide n'est jamais examinée.
    const { prestations, dropped, tronques } = resolveImportedPrestations(raw);
    expect(prestations).toHaveLength(MAX_IMPORT_PRESTATIONS);
    expect(dropped).toBe(0);
    expect(tronques).toBe(1);
  });
});

describe("messagePertesImport — ce qu'on dit à l'artisan", () => {
  it("ne dit rien quand rien n'a été perdu", () => {
    expect(messagePertesImport(12, 0, 0)).toBeNull();
  });

  it("explique la troncature avec le total collé et le geste à faire", () => {
    const msg = messagePertesImport(MAX_IMPORT_PRESTATIONS, 0, 30);
    expect(msg).toContain(`${MAX_IMPORT_PRESTATIONS} prestations retenues sur ${MAX_IMPORT_PRESTATIONS + 30}`);
    expect(msg).toContain("Recolle la suite");
    // Une troncature n'est pas un prix manquant : ne pas envoyer chercher un montant.
    expect(msg).not.toContain("montant");
  });

  it("accorde au singulier pour une seule ligne sans prix", () => {
    const msg = messagePertesImport(5, 1, 0);
    expect(msg).toContain("1 ligne sans prix exploitable a été ignorée");
    expect(msg).not.toContain("lignes");
  });

  it("accorde au pluriel au-delà d'une ligne", () => {
    expect(messagePertesImport(5, 3, 0)).toContain("3 lignes sans prix exploitable ont été ignorées");
  });

  it("cumule les deux causes sans les confondre", () => {
    const msg = messagePertesImport(MAX_IMPORT_PRESTATIONS, 2, 8)!;
    expect(msg).toContain(`sur ${MAX_IMPORT_PRESTATIONS + 10}`); // total collé = retenues + ignorées + coupées
    expect(msg).toContain("Recolle la suite");
    expect(msg).toContain("2 lignes sans prix exploitable");
  });
});
