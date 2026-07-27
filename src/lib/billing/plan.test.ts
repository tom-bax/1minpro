import { describe, it, expect } from "vitest";
import {
  PRO_PRICE_EUR,
  PRO_PRICE_BASIS,
  PRO_PERIOD,
  formatProPrice,
  formatProAmount,
  formatProPeriod,
  FREE_DEVIS_PER_MONTH,
} from "./plan";

describe("offre Pro — source unique de vérité du prix", () => {
  it("expose un montant positif", () => {
    expect(PRO_PRICE_EUR).toBeGreaterThan(0);
  });

  it("formate le prix complet en français", () => {
    expect(formatProPrice()).toBe(`${PRO_PRICE_EUR} € / ${PRO_PERIOD} ${PRO_PRICE_BASIS}`);
  });

  it("formate le montant seul", () => {
    expect(formatProAmount()).toBe(`${PRO_PRICE_EUR} €`);
  });

  it("formate la périodicité seule", () => {
    expect(formatProPeriod()).toBe(`/ ${PRO_PERIOD} ${PRO_PRICE_BASIS}`);
  });

  it("le prix complet est la concaténation du montant et de la périodicité", () => {
    // Garantit que landing (montant + période séparés) et page abonnement
    // (prix complet) ne peuvent pas diverger.
    expect(formatProPrice()).toBe(`${formatProAmount()} ${formatProPeriod()}`);
  });

  it("annonce une base de taxation explicite (obligation d'affichage FR)", () => {
    // Un prix B2B affiché sans mention HT/TTC est ambigu pour l'acheteur pro.
    expect(["HT", "TTC"]).toContain(PRO_PRICE_BASIS);
    expect(formatProPrice()).toContain(PRO_PRICE_BASIS);
  });

  it("réexporte le quota gratuit pour éviter une seconde source de vérité", () => {
    expect(FREE_DEVIS_PER_MONTH).toBeGreaterThan(0);
  });
});
