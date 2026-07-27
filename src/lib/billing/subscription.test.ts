import { describe, it, expect } from "vitest";
import {
  isActive,
  canCreateDevis,
  canModifyDevis,
  mapStripeStatus,
  planLabel,
  currentMonthStartIso,
  FREE_DEVIS_PER_MONTH,
  FREE_MODIFS_PER_DEVIS,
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

describe("canCreateDevis (3 devis / mois)", () => {
  it("autorise sans limite un abonné actif", () => {
    const r = canCreateDevis("active", 9999);
    expect(r.allowed).toBe(true);
    expect(r.remaining).toBe(Infinity);
  });

  it("autorise sous la limite mensuelle et décompte le restant", () => {
    const r = canCreateDevis("trial", 2);
    expect(r.allowed).toBe(true);
    expect(r.remaining).toBe(FREE_DEVIS_PER_MONTH - 2); // 1
  });

  it("bloque à la limite mensuelle", () => {
    const r = canCreateDevis("trial", FREE_DEVIS_PER_MONTH);
    expect(r.allowed).toBe(false);
    expect(r.reason).toBe("free_month_limit");
    expect(r.remaining).toBe(0);
  });

  it("traite past_due et canceled comme le gratuit (limité)", () => {
    expect(canCreateDevis("past_due", FREE_DEVIS_PER_MONTH).allowed).toBe(false);
    expect(canCreateDevis("canceled", 0).allowed).toBe(true);
  });

  it("gère un statut absent comme le gratuit", () => {
    expect(canCreateDevis(null, 0).allowed).toBe(true);
    expect(canCreateDevis(undefined, FREE_DEVIS_PER_MONTH).allowed).toBe(false);
  });
});

describe("canModifyDevis (2 modifications / devis)", () => {
  it("autorise sans limite un abonné actif", () => {
    const r = canModifyDevis("active", 50);
    expect(r.allowed).toBe(true);
    expect(r.remaining).toBe(Infinity);
  });

  it("autorise sous la limite et décompte le restant", () => {
    const r = canModifyDevis("trial", 1);
    expect(r.allowed).toBe(true);
    expect(r.remaining).toBe(FREE_MODIFS_PER_DEVIS - 1); // 1
  });

  it("bloque la 3e modification sur le gratuit", () => {
    const r = canModifyDevis("trial", FREE_MODIFS_PER_DEVIS);
    expect(r.allowed).toBe(false);
    expect(r.reason).toBe("free_modif_limit");
    expect(r.remaining).toBe(0);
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
    expect(planLabel("trial")).toBe("Gratuit");
    expect(planLabel(null)).toBe("Gratuit");
  });
});

describe("currentMonthStartIso — borne unique du quota mensuel", () => {
  it("renvoie le 1er du mois à minuit UTC", () => {
    expect(currentMonthStartIso(new Date("2026-07-17T13:45:12.345Z"))).toBe(
      "2026-07-01T00:00:00.000Z"
    );
  });

  it("gère le tout premier instant du mois", () => {
    expect(currentMonthStartIso(new Date("2026-08-01T00:00:00.000Z"))).toBe(
      "2026-08-01T00:00:00.000Z"
    );
  });

  it("gère le tout dernier instant du mois", () => {
    expect(currentMonthStartIso(new Date("2026-08-31T23:59:59.999Z"))).toBe(
      "2026-08-01T00:00:00.000Z"
    );
  });

  it("gère le passage d'année (janvier)", () => {
    expect(currentMonthStartIso(new Date("2027-01-03T08:00:00.000Z"))).toBe(
      "2027-01-01T00:00:00.000Z"
    );
  });

  it("gère février d'une année bissextile", () => {
    expect(currentMonthStartIso(new Date("2028-02-29T12:00:00.000Z"))).toBe(
      "2028-02-01T00:00:00.000Z"
    );
  });

  it("le quota se remet à zéro à la bascule de mois", () => {
    const finJuillet = currentMonthStartIso(new Date("2026-07-31T23:00:00.000Z"));
    const debutAout = currentMonthStartIso(new Date("2026-08-01T01:00:00.000Z"));
    expect(finJuillet).not.toBe(debutAout);
  });

  it("affichage et blocage partagent la même borne (anti-divergence)", () => {
    // La page abonnement et l'action de génération appellent tous deux cette
    // fonction : à instant égal, la fenêtre comptée doit être identique.
    const t = new Date("2026-07-17T22:30:00.000Z");
    expect(currentMonthStartIso(t)).toBe(currentMonthStartIso(new Date(t)));
  });
});
