import { describe, it, expect } from "vitest";
import { computeTotals, DevisContenuSchema, type LigneDevis } from "./devis";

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
