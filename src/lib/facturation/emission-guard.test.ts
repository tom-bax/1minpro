import { describe, it, expect } from "vitest";
import {
  assessFactureEmission,
  cumulAcomptesPct,
  aDejaUnSolde,
  type FactureExistante,
} from "./emission-guard";

const acompte = (pct: number, statut = "emise"): FactureExistante => ({
  type: "acompte",
  statut,
  acompte_pct: pct,
});
const solde = (statut = "emise"): FactureExistante => ({ type: "solde", statut });

describe("assessFactureEmission — devis non accepté", () => {
  it.each(["brouillon", "envoye", "refuse", null, undefined])(
    "refuse de facturer un devis au statut %o",
    (statut) => {
      const d = assessFactureEmission({
        type: "solde",
        devisStatut: statut as string | null,
      });
      expect(d).toMatchObject({ ok: false, code: "devis_non_accepte" });
    }
  );

  it("autorise sur un devis accepté", () => {
    const d = assessFactureEmission({ type: "solde", devisStatut: "accepte" });
    expect(d).toEqual({ ok: true, type: "solde", acomptePct: null });
  });
});

describe("assessFactureEmission — acomptes (jamais plus de 100 %)", () => {
  it("accepte un premier acompte de 30 %", () => {
    const d = assessFactureEmission({
      type: "acompte",
      devisStatut: "accepte",
      acomptePct: 30,
    });
    expect(d).toEqual({ ok: true, type: "acompte", acomptePct: 30 });
  });

  it("accepte un cumul qui atteint exactement 100 %", () => {
    const d = assessFactureEmission({
      type: "acompte",
      devisStatut: "accepte",
      acomptePct: 70,
      facturesExistantes: [acompte(30)],
    });
    expect(d).toMatchObject({ ok: true, acomptePct: 70 });
  });

  it("REFUSE un cumul qui dépasse 100 % (sur-facturation du client)", () => {
    const d = assessFactureEmission({
      type: "acompte",
      devisStatut: "accepte",
      acomptePct: 50,
      facturesExistantes: [acompte(60)],
    });
    expect(d).toMatchObject({ ok: false, code: "acompte_cumul_depasse" });
    if (!d.ok) expect(d.error).toContain("60");
  });

  it("oriente vers le solde quand les acomptes couvrent déjà 100 %", () => {
    const d = assessFactureEmission({
      type: "acompte",
      devisStatut: "accepte",
      acomptePct: 10,
      facturesExistantes: [acompte(100)],
    });
    expect(d).toMatchObject({ ok: false, code: "acompte_cumul_depasse" });
    if (!d.ok) expect(d.error).toContain("solde");
  });

  it("ne compte pas les acomptes annulés par un avoir", () => {
    const d = assessFactureEmission({
      type: "acompte",
      devisStatut: "accepte",
      acomptePct: 100,
      facturesExistantes: [acompte(100, "annulee")],
    });
    expect(d).toMatchObject({ ok: true, acomptePct: 100 });
  });

  it.each([0, -5, 101, Number.NaN, undefined, null])(
    "refuse un pourcentage invalide (%o)",
    (pct) => {
      const d = assessFactureEmission({
        type: "acompte",
        devisStatut: "accepte",
        acomptePct: pct as number | null,
      });
      expect(d).toMatchObject({ ok: false, code: "acompte_pct_invalide" });
    }
  );

  it("tolère les arrondis flottants sans bloquer (33.33 × 3)", () => {
    const d = assessFactureEmission({
      type: "acompte",
      devisStatut: "accepte",
      acomptePct: 33.34,
      facturesExistantes: [acompte(33.33), acompte(33.33)],
    });
    expect(d.ok).toBe(true);
  });
});

describe("assessFactureEmission — un seul solde par devis", () => {
  it("REFUSE un second solde (le client serait facturé deux fois)", () => {
    const d = assessFactureEmission({
      type: "solde",
      devisStatut: "accepte",
      facturesExistantes: [solde()],
    });
    expect(d).toMatchObject({ ok: false, code: "solde_deja_emis" });
  });

  it("autorise un nouveau solde si le précédent a été annulé par avoir", () => {
    const d = assessFactureEmission({
      type: "solde",
      devisStatut: "accepte",
      facturesExistantes: [solde("annulee")],
    });
    expect(d).toMatchObject({ ok: true, type: "solde" });
  });

  it("un acompte existant n'empêche pas le solde", () => {
    const d = assessFactureEmission({
      type: "solde",
      devisStatut: "accepte",
      facturesExistantes: [acompte(30)],
    });
    expect(d).toMatchObject({ ok: true, type: "solde" });
  });
});

describe("helpers de cumul", () => {
  it("cumulAcomptesPct ignore soldes et annulés", () => {
    expect(
      cumulAcomptesPct([acompte(30), acompte(20, "annulee"), solde(), acompte(10)])
    ).toBe(40);
  });

  it("cumulAcomptesPct tolère un acompte_pct absent", () => {
    expect(cumulAcomptesPct([{ type: "acompte", statut: "emise" }])).toBe(0);
  });

  it("aDejaUnSolde ignore les soldes annulés", () => {
    expect(aDejaUnSolde([solde("annulee")])).toBe(false);
    expect(aDejaUnSolde([solde("payee")])).toBe(true);
  });
});

describe("assessFactureEmission — double soumission (double-clic)", () => {
  const NOW = new Date("2026-07-20T10:00:00.000Z");
  const ilYa = (ms: number) => new Date(NOW.getTime() - ms).toISOString();

  it("REFUSE un acompte identique émis il y a 2 secondes", () => {
    const d = assessFactureEmission({
      type: "acompte",
      devisStatut: "accepte",
      acomptePct: 30,
      facturesExistantes: [{ ...acompte(30), created_at: ilYa(2_000) }],
      now: NOW,
    });
    expect(d).toMatchObject({ ok: false, code: "double_soumission" });
  });

  it("autorise le même acompte au-delà de la fenêtre (émission voulue)", () => {
    const d = assessFactureEmission({
      type: "acompte",
      devisStatut: "accepte",
      acomptePct: 30,
      facturesExistantes: [{ ...acompte(30), created_at: ilYa(60_000) }],
      now: NOW,
    });
    expect(d).toMatchObject({ ok: true, acomptePct: 30 });
  });

  it("autorise un acompte de pourcentage DIFFÉRENT dans la fenêtre", () => {
    const d = assessFactureEmission({
      type: "acompte",
      devisStatut: "accepte",
      acomptePct: 20,
      facturesExistantes: [{ ...acompte(30), created_at: ilYa(2_000) }],
      now: NOW,
    });
    expect(d).toMatchObject({ ok: true, acomptePct: 20 });
  });

  it("ignore une facture annulée, même récente", () => {
    const d = assessFactureEmission({
      type: "acompte",
      devisStatut: "accepte",
      acomptePct: 30,
      facturesExistantes: [{ ...acompte(30, "annulee"), created_at: ilYa(1_000) }],
      now: NOW,
    });
    expect(d).toMatchObject({ ok: true });
  });

  it("tolère une facture sans date de création", () => {
    const d = assessFactureEmission({
      type: "acompte",
      devisStatut: "accepte",
      acomptePct: 30,
      facturesExistantes: [{ ...acompte(30), created_at: null }],
      now: NOW,
    });
    expect(d).toMatchObject({ ok: true });
  });

  it("le plafond de 100 % reste prioritaire sur la détection de doublon", () => {
    const d = assessFactureEmission({
      type: "acompte",
      devisStatut: "accepte",
      acomptePct: 80,
      facturesExistantes: [{ ...acompte(80), created_at: ilYa(1_000) }],
      now: NOW,
    });
    expect(d).toMatchObject({ ok: false, code: "acompte_cumul_depasse" });
  });
});
