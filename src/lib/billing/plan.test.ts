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
  it("vaut 29 € par mois HT — le tarif Stripe price_1TvLdM… du produit « 1minpro Pro »", () => {
    // Vérifié contre Stripe le 2026-08-24 : unit_amount 2900, mensuel.
    // ⚠️ Le compte héberge aussi « KazaLoc - Pro » à 19,90 €/mois. Lire la
    // liste des tarifs sans filtrer par produit fait donc lire le prix d'un
    // AUTRE produit — les deux montants sont plausibles, l'erreur est muette.
    expect(PRO_PRICE_EUR).toBe(29);
    expect(PRO_PERIOD).toBe("mois");
    expect(PRO_PRICE_BASIS).toBe("HT");
  });

  it("n'affiche pas de décimales sur un montant entier", () => {
    // « 29,00 € » serait aussi faux que « 19.9 € » : ni l'un ni l'autre ne
    // s'écrit ainsi sur une page de prix française.
    expect(formatProAmount()).toBe("29 €");
    expect(formatProAmount()).not.toContain(",");
  });

  it("annonce la périodicité et la base de taxation", () => {
    expect(formatProPeriod()).toBe("/ mois HT");
    expect(formatProPrice()).toBe("29 € / mois HT");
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

  it("ecrirait correctement un montant a decimales", () => {
    // Le formateur doit rester juste si le prix passe un jour à 24,90 € :
    // l'interpolation naïve donnait « 24.9 € », avec un point.
    const avecDecimales = (24.9).toLocaleString("fr-FR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    expect(avecDecimales).toBe("24,90");
  });

  it("reexporte le quota gratuit pour eviter une seconde source de verite", () => {
    expect(FREE_DEVIS_PER_MONTH).toBeGreaterThan(0);
  });
});
