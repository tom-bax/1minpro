import { describe, it, expect } from "vitest";
import {
  assessPdfReadiness,
  PDF_SIRET_MISSING_ERROR,
  type PdfArtisanProfile,
} from "./pdf-readiness";

const complet: PdfArtisanProfile = {
  siret: "12345678901234",
  raison_sociale: "Bax Rénovation",
  adresse_complete: "1 rue des Artisans, 97460 Saint-Paul",
  assurance_decennale: { assureur: "AXA" },
  mediateur_nom: "MEDICYS",
};

describe("assessPdfReadiness — blocage SIRET (comportement préservé)", () => {
  it("bloque un profil sans SIRET, avec le message historique", () => {
    const r = assessPdfReadiness({ ...complet, siret: null });
    expect(r).toEqual({ ok: false, error: PDF_SIRET_MISSING_ERROR });
  });

  it.each([null, undefined, "", "   "])(
    "bloque quand le SIRET est vide/absent (%o)",
    (siret) => {
      const r = assessPdfReadiness({ ...complet, siret: siret as string | null });
      expect(r.ok).toBe(false);
    }
  );

  it("bloque un profil null/undefined", () => {
    expect(assessPdfReadiness(null).ok).toBe(false);
    expect(assessPdfReadiness(undefined).ok).toBe(false);
  });
});

describe("assessPdfReadiness — mentions légales (warnings non bloquants)", () => {
  it("un profil complet génère sans warning", () => {
    expect(assessPdfReadiness(complet)).toEqual({ ok: true, warnings: [] });
  });

  it("SIRET seul → génère mais signale toutes les mentions manquantes", () => {
    const r = assessPdfReadiness({ siret: "12345678901234" });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.warnings).toEqual([
        "raison_sociale",
        "adresse_complete",
        "assurance_decennale",
        "mediateur",
      ]);
    }
  });

  it("signale la décennale quand l'assureur est vide", () => {
    const r = assessPdfReadiness({ ...complet, assurance_decennale: { assureur: "" } });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.warnings).toContain("assurance_decennale");
  });

  it("signale la décennale quand l'objet est null", () => {
    const r = assessPdfReadiness({ ...complet, assurance_decennale: null });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.warnings).toContain("assurance_decennale");
  });

  it("signale le médiateur manquant sans bloquer", () => {
    const r = assessPdfReadiness({ ...complet, mediateur_nom: null });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.warnings).toEqual(["mediateur"]);
  });

  it("traite les champs en espaces seuls comme manquants", () => {
    const r = assessPdfReadiness({ ...complet, raison_sociale: "   ", adresse_complete: "\t" });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.warnings).toEqual(["raison_sociale", "adresse_complete"]);
  });
});
