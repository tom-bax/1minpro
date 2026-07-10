import { describe, it, expect } from "vitest";
import {
  ParsedPrestationsSchema,
  ParsedPrestationSchema,
  buildImportPrestationsSystemPrompt,
  parsePriceFr,
  normalizeUnite,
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
