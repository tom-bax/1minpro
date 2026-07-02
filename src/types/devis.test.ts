import { describe, it, expect } from "vitest";
import { computeTotals } from "@/lib/devis/totals";
import {
  DevisContenuSchema,
  DevisToolOutputSchema,
  MAX_LIGNES_DEVIS,
  type LigneDevis,
} from "./devis";

type Input = Omit<LigneDevis, "total_ht">;

describe("computeTotals", () => {
  it("calcule HT/TVA/TTC sur une ligne simple", () => {
    const lignes: Input[] = [
      { description: "Pose placo", quantite: 10, unite: "m²", prix_unitaire_ht: 25, tva: 10 },
    ];
    const r = computeTotals(lignes);
    expect(r.total_ht).toBe(250);
    expect(r.total_tva).toBe(25);
    expect(r.total_ttc).toBe(275);
    expect(r.lignesWithTotals[0].total_ht).toBe(250);
  });

  it("agrège plusieurs taux de TVA distincts", () => {
    const lignes: Input[] = [
      { description: "MO", quantite: 1, unite: "forfait", prix_unitaire_ht: 100, tva: 10 },
      { description: "Fourniture", quantite: 1, unite: "forfait", prix_unitaire_ht: 100, tva: 20 },
    ];
    const r = computeTotals(lignes);
    expect(r.total_ht).toBe(200);
    expect(r.total_tva).toBe(30); // 10 + 20
    expect(r.total_ttc).toBe(230);
  });

  it("arrondit correctement au centime", () => {
    const lignes: Input[] = [
      { description: "Découpe", quantite: 3, unite: "u", prix_unitaire_ht: 33.333, tva: 20 },
    ];
    const r = computeTotals(lignes);
    expect(r.total_ht).toBe(100); // 99.999 → 100.00
    expect(r.total_ttc).toBe(120);
  });

  it("gère le taux 5,5 %", () => {
    const lignes: Input[] = [
      { description: "Isolation", quantite: 50, unite: "m²", prix_unitaire_ht: 20, tva: 5.5 },
    ];
    const r = computeTotals(lignes);
    expect(r.total_ht).toBe(1000);
    expect(r.total_tva).toBe(55);
    expect(r.total_ttc).toBe(1055);
  });

  it("produit un objet conforme au schéma Zod du devis", () => {
    const { lignesWithTotals, total_ht, total_tva, total_ttc } = computeTotals([
      { description: "Cloison", quantite: 12, unite: "m²", prix_unitaire_ht: 45, tva: 10 },
    ]);
    const parsed = DevisContenuSchema.safeParse({
      titre: "Test",
      description_travaux: "desc",
      lignes: lignesWithTotals,
      total_ht,
      total_tva,
      total_ttc,
      validite_jours: 30,
    });
    expect(parsed.success).toBe(true);
  });
});

describe("DevisToolOutputSchema — validation runtime de la sortie IA", () => {
  const ligneOk = {
    description: "Pose de plaques BA13",
    quantite: 20,
    unite: "m²",
    prix_unitaire_ht: 35,
    tva: 10,
  };
  const outputOk = {
    titre: "Cloison placo",
    description_travaux: "Montage d'une cloison",
    lignes: [ligneOk],
  };

  it("accepte une sortie bien formée", () => {
    expect(DevisToolOutputSchema.safeParse(outputOk).success).toBe(true);
  });

  it("rejette un prix unitaire négatif", () => {
    expect(
      DevisToolOutputSchema.safeParse({ ...outputOk, lignes: [{ ...ligneOk, prix_unitaire_ht: -10 }] }).success
    ).toBe(false);
  });

  it("rejette une quantité nulle ou négative", () => {
    expect(DevisToolOutputSchema.safeParse({ ...outputOk, lignes: [{ ...ligneOk, quantite: 0 }] }).success).toBe(false);
    expect(DevisToolOutputSchema.safeParse({ ...outputOk, lignes: [{ ...ligneOk, quantite: -5 }] }).success).toBe(false);
  });

  it("rejette un taux de TVA hors barème légal", () => {
    expect(DevisToolOutputSchema.safeParse({ ...outputOk, lignes: [{ ...ligneOk, tva: 7 }] }).success).toBe(false);
  });

  it("rejette une unité inconnue", () => {
    expect(
      DevisToolOutputSchema.safeParse({ ...outputOk, lignes: [{ ...ligneOk, unite: "palette" }] }).success
    ).toBe(false);
  });

  it("rejette une liste de lignes vide", () => {
    expect(DevisToolOutputSchema.safeParse({ ...outputOk, lignes: [] }).success).toBe(false);
  });

  it("rejette au-delà de MAX_LIGNES_DEVIS lignes (garde-fou anti-abus)", () => {
    const lignes = Array.from({ length: MAX_LIGNES_DEVIS + 1 }, () => ({ ...ligneOk }));
    expect(DevisToolOutputSchema.safeParse({ ...outputOk, lignes }).success).toBe(false);
  });

  it("ne fait jamais confiance aux total_* du modèle (recalcul serveur)", () => {
    const res = DevisToolOutputSchema.safeParse({
      ...outputOk,
      lignes: [{ ...ligneOk, total_ht: 99999 }],
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(computeTotals(res.data.lignes).total_ht).toBe(700); // 20 × 35
    }
  });
});
