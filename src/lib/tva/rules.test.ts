import { describe, it, expect } from "vitest";
import {
  determineTvaRate,
  isPrestationEnergetique,
  suggestTvaForDesignation,
  type TvaContext,
} from "./rules";

describe("determineTvaRate", () => {
  // ── Locaux professionnels ───────────────────────────────────────────────────
  it("retourne 20% pour un local professionnel", () => {
    const ctx: TvaContext = { typeBatiment: "local_professionnel", typeTravaux: "renovation_standard" };
    const result = determineTvaRate(ctx);
    expect(result.taux).toBe(20);
    expect(result.alerteAttestationClient).toBe(false);
    expect(result.baseJuridique).toBe("CGI art. 278");
  });

  // ── Logement neuf ───────────────────────────────────────────────────────────
  it("retourne 20% pour un logement neuf", () => {
    const ctx: TvaContext = { typeBatiment: "logement_neuf", typeTravaux: "renovation_standard" };
    expect(determineTvaRate(ctx).taux).toBe(20);
  });

  it("retourne 20% si anneeConstruction < 2 ans même avec typeBatiment logement_existant", () => {
    const ctx: TvaContext = {
      typeBatiment: "logement_existant",
      typeTravaux: "renovation_standard",
      anneeConstruction: new Date().getFullYear() - 1,
      dateDevis: new Date(),
    };
    expect(determineTvaRate(ctx).taux).toBe(20);
  });

  // ── Logement existant – rénovation standard ────────────────────────────────
  it("retourne 10% pour rénovation standard sur logement existant", () => {
    const ctx: TvaContext = { typeBatiment: "logement_existant", typeTravaux: "renovation_standard" };
    const result = determineTvaRate(ctx);
    expect(result.taux).toBe(10);
    expect(result.baseJuridique).toBe("CGI art. 279-0 bis");
    expect(result.alerteAttestationClient).toBe(false);
  });

  it("retourne 10% pour logement existant de plus de 5 ans", () => {
    const ctx: TvaContext = {
      typeBatiment: "logement_existant",
      typeTravaux: "renovation_standard",
      anneeConstruction: new Date().getFullYear() - 5,
    };
    expect(determineTvaRate(ctx).taux).toBe(10);
  });

  // ── Amélioration énergétique ───────────────────────────────────────────────
  it("retourne 5.5% pour amélioration énergétique sur logement existant", () => {
    const ctx: TvaContext = { typeBatiment: "logement_existant", typeTravaux: "amelioration_energetique" };
    const result = determineTvaRate(ctx);
    expect(result.taux).toBe(5.5);
    expect(result.baseJuridique).toBe("CGI art. 278-0 bis A");
    expect(result.alerteAttestationClient).toBe(true);
  });

  it("retourne 20% et non 5.5% pour amélioration énergétique sur logement neuf", () => {
    const ctx: TvaContext = { typeBatiment: "logement_neuf", typeTravaux: "amelioration_energetique" };
    expect(determineTvaRate(ctx).taux).toBe(20);
  });

  it("retourne 20% pour amélioration énergétique sur local pro", () => {
    const ctx: TvaContext = { typeBatiment: "local_professionnel", typeTravaux: "amelioration_energetique" };
    expect(determineTvaRate(ctx).taux).toBe(20);
  });
});

describe("isPrestationEnergetique", () => {
  const eligibles = [
    "Isolation des combles perdus",
    "Doublage thermique mur laine de verre",
    "Pose complexe isolant polyuréthane",
    "ITI murs intérieurs",
    "Isolation toiture-terrasse laine de roche",
  ];

  const nonEligibles = [
    "Pose placo BA13 standard",
    "Joints et bandes finition",
    "Faux plafond BA13",
    "Cloison phonique",
    "Dépose ancienne cloison",
  ];

  it.each(eligibles)("détecte correctement comme énergétique : %s", (d) => {
    expect(isPrestationEnergetique(d)).toBe(true);
  });

  it.each(nonEligibles)("ne détecte pas comme énergétique : %s", (d) => {
    expect(isPrestationEnergetique(d)).toBe(false);
  });
});

describe("suggestTvaForDesignation", () => {
  it("suggère 10% pour placo sur logement existant", () => {
    expect(suggestTvaForDesignation("Pose placo BA13", "logement_existant").taux).toBe(10);
  });

  it("suggère 5.5% pour isolation sur logement existant", () => {
    expect(suggestTvaForDesignation("Doublage thermique laine de verre", "logement_existant").taux).toBe(5.5);
  });

  it("suggère 20% pour n'importe quoi sur local pro", () => {
    expect(suggestTvaForDesignation("Isolation laine de verre", "local_professionnel").taux).toBe(20);
  });
});
