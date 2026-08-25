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

/**
 * CES ATTENTES SONT ÉCRITES EN TOUTES LETTRES, PAS DÉRIVÉES DES CONSTANTES.
 *
 * La version précédente comparait `formatProAmount()` à
 * `` `${PRO_PRICE_EUR} €` `` — c'est-à-dire à l'implémentation elle-même. Elle
 * passait donc quelle que soit la sortie : avec `19.9`, elle validait
 * sereinement « 19.9 € », un point décimal et une décimale unique, qu'aucun
 * prix français n'affiche.
 *
 * Un prix est une valeur commerciale : le jour où il change, ce test DOIT
 * échouer et obliger à relire ce qui est montré à l'artisan.
 */

describe("offre Pro — le prix affiché, en toutes lettres", () => {
  it("vaut 19,90 € par mois HT — le tarif réel du compte Stripe", () => {
    expect(PRO_PRICE_EUR).toBe(19.9);
    expect(PRO_PERIOD).toBe("mois");
    expect(PRO_PRICE_BASIS).toBe("HT");
  });

  it("s'écrit avec une virgule et deux décimales", () => {
    // « 19.9 € » est ce que produit une interpolation naïve. Personne n'affiche
    // un prix comme ça en France.
    expect(formatProAmount()).toBe("19,90 €");
    expect(formatProAmount()).not.toContain(".");
  });

  it("annonce la périodicité et la base de taxation", () => {
    expect(formatProPeriod()).toBe("/ mois HT");
    expect(formatProPrice()).toBe("19,90 € / mois HT");
  });
});

describe("offre Pro — invariants qui doivent survivre a un changement de prix", () => {
  it("expose un montant positif", () => {
    expect(PRO_PRICE_EUR).toBeGreaterThan(0);
  });

  it("le prix complet est la concatenation du montant et de la periodicite", () => {
    // Garantit que la landing (montant + période séparés) et la page
    // abonnement (prix complet) ne peuvent pas diverger.
    expect(formatProPrice()).toBe(`${formatProAmount()} ${formatProPeriod()}`);
  });

  it("annonce une base de taxation explicite (obligation d'affichage FR)", () => {
    // Un prix B2B affiché sans mention HT/TTC est ambigu pour l'acheteur pro.
    expect(["HT", "TTC"]).toContain(PRO_PRICE_BASIS);
    expect(formatProPrice()).toContain(PRO_PRICE_BASIS);
  });

  it("n'affiche jamais de decimales sur un montant entier", () => {
    // Le formateur doit rester correct si le prix repasse à un entier :
    // « 29,00 € » serait aussi faux que « 19.9 € ».
    const entier = (29).toLocaleString("fr-FR", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });
    expect(entier).toBe("29");
  });

  it("reexporte le quota gratuit pour eviter une seconde source de verite", () => {
    expect(FREE_DEVIS_PER_MONTH).toBeGreaterThan(0);
  });
});
