import { describe, it, expect } from "vitest";
import {
  ParsedPrestationsSchema,
  ParsedPrestationSchema,
  buildImportPrestationsSystemPrompt,
  MAX_IMPORT_PRESTATIONS,
} from "@/lib/ai/import-prestations";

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
