import { describe, it, expect } from "vitest";
import { buildAcompteContenu, buildSoldeContenu, buildAvoirContenu } from "./from-devis";
import { FactureContenuSchema } from "./types";
import type { DevisContenu } from "@/types/devis";

/** Devis à TVA mixte : 1000 € HT @10% + 500 € HT @20%. */
const devis: DevisContenu = {
  titre: "Rénovation",
  description_travaux: "…",
  lignes: [
    { description: "Pose placo", quantite: 40, unite: "m²", prix_unitaire_ht: 25, tva: 10, total_ht: 1000 },
    { description: "Fourniture", quantite: 1, unite: "forfait", prix_unitaire_ht: 500, tva: 20, total_ht: 500 },
  ],
  total_ht: 1500,
  total_tva: 200, // 100 + 100
  total_ttc: 1700,
  validite_jours: 30,
};

describe("buildAcompteContenu", () => {
  it("prélève le pourcentage par taux de TVA (préserve les taux)", () => {
    const { contenu, acompte_pct } = buildAcompteContenu(devis, 30);
    expect(acompte_pct).toBe(30);
    // 30% de 1000@10 = 300 HT ; 30% de 500@20 = 150 HT
    expect(contenu.total_ht).toBe(450);
    expect(contenu.total_tva).toBe(60); // 30 (10%) + 30 (20%)
    expect(contenu.total_ttc).toBe(510);
    expect(contenu.lignes).toHaveLength(2); // une ligne par taux
    expect(FactureContenuSchema.safeParse(contenu).success).toBe(true);
  });

  it("rejette un pourcentage hors [1,100]", () => {
    expect(() => buildAcompteContenu(devis, 0)).toThrow();
    expect(() => buildAcompteContenu(devis, 150)).toThrow();
    expect(() => buildAcompteContenu(devis, Number.NaN)).toThrow();
  });
});

describe("buildSoldeContenu", () => {
  it("reprend le devis complet et déduit les acomptes sur le net à payer", () => {
    const { contenu, net_a_payer_ttc } = buildSoldeContenu(devis, 510);
    expect(contenu.total_ttc).toBe(1700); // montant plein conservé (TVA juste)
    expect(contenu.acomptes_deduits_ttc).toBe(510);
    expect(net_a_payer_ttc).toBe(1190); // 1700 - 510
    expect(FactureContenuSchema.safeParse(contenu).success).toBe(true);
  });

  it("sans acompte, le net à payer égale le total TTC", () => {
    const { net_a_payer_ttc } = buildSoldeContenu(devis);
    expect(net_a_payer_ttc).toBe(1700);
  });
});

describe("buildAvoirContenu", () => {
  it("recopie les montants (positifs) et marque l'avoir", () => {
    const { contenu } = buildSoldeContenu(devis);
    const avoir = buildAvoirContenu(contenu, "Erreur de métré");
    expect(avoir.total_ttc).toBe(1700);
    expect(avoir.note).toContain("Avoir");
    expect(avoir.acomptes_deduits_ttc).toBeUndefined();
  });
});
