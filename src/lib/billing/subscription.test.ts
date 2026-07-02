import { describe, it, expect } from "vitest";
import {
  isActive,
  canCreateDevis,
  mapStripeStatus,
  planLabel,
  TRIAL_DEVIS_LIMIT,
} from "./subscription";

describe("isActive", () => {
  it("vrai uniquement pour le statut active", () => {
    expect(isActive("active")).toBe(true);
    expect(isActive("trial")).toBe(false);
    expect(isActive("past_due")).toBe(false);
    expect(isActive(null)).toBe(false);
    expect(isActive(undefined)).toBe(false);
  });
});

describe("canCreateDevis", () => {
  it("autorise sans limite un abonné actif", () => {
    const r = canCreateDevis("active", 9999);
    expect(r.allowed).toBe(true);
    expect(r.remaining).toBe(Infinity);
  });

  it("autorise un trial sous la limite et décompte le restant", () => {
    const r = canCreateDevis("trial", 2);
    expect(r.allowed).toBe(true);
    expect(r.remaining).toBe(TRIAL_DEVIS_LIMIT - 2);
  });

  it("bloque un trial à la limite", () => {
    const r = canCreateDevis("trial", TRIAL_DEVIS_LIMIT);
    expect(r.allowed).toBe(false);
    expect(r.reason).toBe("trial_limit");
    expect(r.remaining).toBe(0);
  });

  it("traite past_due et canceled comme le trial (limité)", () => {
    expect(canCreateDevis("past_due", TRIAL_DEVIS_LIMIT).allowed).toBe(false);
    expect(canCreateDevis("canceled", 0).allowed).toBe(true);
  });

  it("gère un statut absent comme un trial", () => {
    expect(canCreateDevis(null, 0).allowed).toBe(true);
    expect(canCreateDevis(undefined, TRIAL_DEVIS_LIMIT).allowed).toBe(false);
  });
});

describe("mapStripeStatus", () => {
  it("mappe les statuts actifs", () => {
    expect(mapStripeStatus("active")).toBe("active");
    expect(mapStripeStatus("trialing")).toBe("active");
  });
  it("mappe les impayés", () => {
    expect(mapStripeStatus("past_due")).toBe("past_due");
    expect(mapStripeStatus("unpaid")).toBe("past_due");
  });
  it("mappe les résiliations", () => {
    expect(mapStripeStatus("canceled")).toBe("canceled");
    expect(mapStripeStatus("incomplete_expired")).toBe("canceled");
  });
  it("retombe sur trial par défaut", () => {
    expect(mapStripeStatus("incomplete")).toBe("trial");
    expect(mapStripeStatus("n_importe_quoi")).toBe("trial");
  });
});

describe("planLabel", () => {
  it("affiche le bon libellé", () => {
    expect(planLabel("active")).toBe("Pro");
    expect(planLabel("past_due")).toContain("paiement");
    expect(planLabel("canceled")).toBe("Résilié");
    expect(planLabel("trial")).toBe("Essai gratuit");
    expect(planLabel(null)).toBe("Essai gratuit");
  });
});
