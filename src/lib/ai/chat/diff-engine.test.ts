import { describe, it, expect } from "vitest";
import { computeDiff, applyToolOps } from "./diff-engine";
import type { DevisContenu } from "@/types/devis";

function baseDevis(): DevisContenu {
  return {
    titre: "Rénovation",
    description_travaux: "Travaux test",
    lignes: [
      { description: "Pose placo", quantite: 10, unite: "m²", prix_unitaire_ht: 25, tva: 10, total_ht: 250 },
      { description: "Cloison", quantite: 5, unite: "m²", prix_unitaire_ht: 40, tva: 10, total_ht: 200 },
    ],
    total_ht: 450,
    total_tva: 45,
    total_ttc: 495,
    validite_jours: 30,
  };
}

describe("computeDiff", () => {
  it("ne détecte aucun changement entre deux devis identiques", () => {
    const d = computeDiff(baseDevis(), baseDevis());
    expect(d.hasChanges).toBe(false);
    expect(d.lignes.every((l) => l.type === "unchanged")).toBe(true);
  });

  it("détecte une ligne ajoutée", () => {
    const after = baseDevis();
    after.lignes.push({ description: "Peinture", quantite: 20, unite: "m²", prix_unitaire_ht: 15, tva: 10, total_ht: 300 });
    const d = computeDiff(baseDevis(), after);
    expect(d.hasChanges).toBe(true);
    expect(d.lignes.find((l) => l.type === "added")).toBeTruthy();
  });

  it("détecte une ligne modifiée avec le détail des changements", () => {
    const after = baseDevis();
    after.lignes[0].prix_unitaire_ht = 30;
    const d = computeDiff(baseDevis(), after);
    const modified = d.lignes.find((l) => l.type === "modified");
    expect(modified).toBeTruthy();
    expect(modified?.changes?.prix_unitaire_ht).toEqual({ before: 25, after: 30 });
  });

  it("détecte une ligne supprimée", () => {
    const after = baseDevis();
    after.lignes.pop();
    const d = computeDiff(baseDevis(), after);
    expect(d.lignes.find((l) => l.type === "removed")).toBeTruthy();
  });
});

describe("applyToolOps", () => {
  it("ajoute une ligne et recalcule les totaux", () => {
    const out = applyToolOps(baseDevis(), [
      { tool: "add_line", input: { description: "Enduit", quantite: 10, unite: "m²", prix_unitaire_ht: 12, tva: 10 } },
    ]);
    expect(out.lignes).toHaveLength(3);
    expect(out.total_ht).toBe(450 + 120);
  });

  it("modifie une ligne existante", () => {
    const out = applyToolOps(baseDevis(), [
      { tool: "modify_line", input: { line_index: 0, quantite: 20 } },
    ]);
    expect(out.lignes[0].quantite).toBe(20);
    expect(out.lignes[0].total_ht).toBe(500);
  });

  it("supprime une ligne", () => {
    const out = applyToolOps(baseDevis(), [{ tool: "remove_line", input: { line_index: 1 } }]);
    expect(out.lignes).toHaveLength(1);
    expect(out.total_ht).toBe(250);
  });

  it("change le taux de TVA sur toutes les lignes", () => {
    const out = applyToolOps(baseDevis(), [
      { tool: "change_tva_rate", input: { taux: 20, scope: "all" } },
    ]);
    expect(out.lignes.every((l) => l.tva === 20)).toBe(true);
    expect(out.total_tva).toBe(90); // 450 * 20%
  });

  it("applique une remise en pourcentage", () => {
    const out = applyToolOps(baseDevis(), [
      { tool: "apply_discount", input: { type: "pct", value: 10, scope: "all" } },
    ]);
    expect(out.total_ht).toBeCloseTo(405, 2); // 450 - 10%
  });

  it("met à jour les conditions et la validité", () => {
    const out = applyToolOps(baseDevis(), [
      { tool: "update_conditions", input: { conditions: "Acompte 40%", validite_jours: 60 } },
    ]);
    expect(out.conditions).toBe("Acompte 40%");
    expect(out.validite_jours).toBe(60);
  });

  it("ignore search_catalog (lecture seule)", () => {
    const out = applyToolOps(baseDevis(), [{ tool: "search_catalog", input: { query: "placo" } }]);
    expect(out.total_ht).toBe(450);
  });
});
