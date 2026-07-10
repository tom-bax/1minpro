import { describe, it, expect } from "vitest";
import { computeDevisStats, type DevisStatRow } from "@/lib/devis/stats";

/** Fabrique une ligne de devis minimale, surchargée au besoin. */
function row(over: Partial<DevisStatRow>): DevisStatRow {
  return {
    statut: "brouillon",
    total_ht: null,
    total_ttc: null,
    envoye_le: null,
    accepte_le: null,
    refuse_le: null,
    ...over,
  };
}

describe("computeDevisStats", () => {
  it("renvoie des zéros/null sur un jeu vide", () => {
    const s = computeDevisStats([]);
    expect(s).toEqual({
      nbDevis: 0,
      nbAcceptes: 0,
      nbEnvoyes: 0,
      caSigneHt: 0,
      panierMoyenHt: null,
      tauxAcceptation: null,
      delaiReponseMoyenJours: null,
    });
  });

  it("ne compte pas les brouillons comme envoyés", () => {
    const s = computeDevisStats([row({}), row({})]);
    expect(s.nbDevis).toBe(2);
    expect(s.nbEnvoyes).toBe(0);
    expect(s.tauxAcceptation).toBeNull();
  });

  it("calcule CA signé HT et panier moyen sur les seuls acceptés", () => {
    const s = computeDevisStats([
      row({ statut: "accepte", total_ht: 1000 }),
      row({ statut: "accepte", total_ht: 3000 }),
      row({ statut: "refuse", total_ht: 9999 }), // ignoré dans le CA
      row({ statut: "envoye", total_ht: 5000 }), // ignoré dans le CA
    ]);
    expect(s.caSigneHt).toBe(4000);
    expect(s.nbAcceptes).toBe(2);
    expect(s.panierMoyenHt).toBe(2000);
  });

  it("calcule le taux d'acceptation sur les devis envoyés", () => {
    const s = computeDevisStats([
      row({ statut: "accepte", total_ht: 100 }),
      row({ statut: "refuse" }),
      row({ statut: "envoye" }),
      row({ statut: "brouillon" }), // hors dénominateur
    ]);
    // 1 accepté / 3 envoyés
    expect(s.nbEnvoyes).toBe(3);
    expect(s.tauxAcceptation).toBeCloseTo(1 / 3, 5);
  });

  it("traite un total_ht null comme 0 dans le CA", () => {
    const s = computeDevisStats([
      row({ statut: "accepte", total_ht: null }),
      row({ statut: "accepte", total_ht: 500 }),
    ]);
    expect(s.caSigneHt).toBe(500);
    expect(s.panierMoyenHt).toBe(250);
  });

  it("moyenne le délai de réponse envoi → décision, acceptation comme refus", () => {
    const s = computeDevisStats([
      row({
        statut: "accepte",
        total_ht: 100,
        envoye_le: "2026-07-01T00:00:00Z",
        accepte_le: "2026-07-04T00:00:00Z", // 3 j
      }),
      row({
        statut: "refuse",
        envoye_le: "2026-07-01T00:00:00Z",
        refuse_le: "2026-07-02T00:00:00Z", // 1 j
      }),
    ]);
    expect(s.delaiReponseMoyenJours).toBeCloseTo(2, 5);
  });

  it("ignore les décidés sans dates exploitables (ou date de décision antérieure à l'envoi)", () => {
    const s = computeDevisStats([
      row({ statut: "accepte", total_ht: 100 }), // pas de dates → ignoré du délai
      row({
        statut: "accepte",
        total_ht: 100,
        envoye_le: "2026-07-10T00:00:00Z",
        accepte_le: "2026-07-01T00:00:00Z", // décision avant envoi → ignoré
      }),
      row({
        statut: "refuse",
        envoye_le: "2026-07-01T00:00:00Z",
        refuse_le: "2026-07-06T00:00:00Z", // 5 j → seul retenu
      }),
    ]);
    expect(s.delaiReponseMoyenJours).toBeCloseTo(5, 5);
  });
});
