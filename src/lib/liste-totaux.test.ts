import { describe, it, expect } from "vitest";
import { resumerListe, formaterNombre, FENETRE_LISTE } from "./liste-totaux";

const DEVIS = { singulier: "devis", pluriel: "devis" };
const FACTURES = { singulier: "facture", pluriel: "factures" };
const lignes = (n: number) => Array.from({ length: n }, (_, i) => i);

describe("formaterNombre", () => {
  it("groupe les milliers avec l'espace fine insecable du francais", () => {
    expect(formaterNombre(0)).toBe("0");
    expect(formaterNombre(999)).toBe("999");
    expect(formaterNombre(1000)).toBe("1\u202f000");
    expect(formaterNombre(1240)).toBe("1\u202f240");
    expect(formaterNombre(1234567)).toBe("1\u202f234\u202f567");
  });
});

describe("resumerListe — une erreur n'est jamais un zero", () => {
  it("une lecture en echec ne devient pas une liste vide", () => {
    expect(resumerListe({ erreur: new Error("réseau"), total: null, lignes: null, nom: DEVIS }))
      .toEqual({ etat: "erreur" });
  });

  it("une erreur prime meme quand des lignes ont ete ramenees", () => {
    // Cas reel : le comptage echoue, la lecture des lignes reussit. Afficher
    // « 27 devis » serait un total invente a partir d'une fenetre.
    expect(resumerListe({ erreur: new Error("timeout"), total: null, lignes: lignes(27), nom: DEVIS }))
      .toEqual({ etat: "erreur" });
  });

  it("un total absent SANS erreur declaree reste inconnu, pas nul", () => {
    // `count` vaut null aussi bien sur echec que sur absence. Le montrer comme
    // « 0 facture » dirait a un artisan installe qu'il n'a rien facture.
    expect(resumerListe({ erreur: null, total: null, lignes: lignes(3), nom: FACTURES }))
      .toEqual({ etat: "erreur" });
    expect(resumerListe({ erreur: null, total: undefined, lignes: null, nom: FACTURES }))
      .toEqual({ etat: "erreur" });
  });
});

describe("resumerListe — etat vide", () => {
  it("zero ligne comptee et zero ligne lue est un vrai vide", () => {
    expect(resumerListe({ erreur: null, total: 0, lignes: [], nom: DEVIS })).toEqual({ etat: "vide" });
  });
});

describe("resumerListe — le total affiche est le total reel", () => {
  it("sous la fenetre, le total est exact et rien n'est annonce comme tronque", () => {
    const r = resumerListe({ erreur: null, total: 27, lignes: lignes(27), nom: DEVIS });
    expect(r).toMatchObject({ etat: "pret", total: 27, affichees: 27, tronquee: false });
    expect(r.etat === "pret" && r.libelle).toBe("27 devis au total");
  });

  it("accorde le singulier", () => {
    const r = resumerListe({ erreur: null, total: 1, lignes: lignes(1), nom: FACTURES });
    expect(r.etat === "pret" && r.libelle).toBe("1 facture au total");
  });

  it("LE DEFAUT CORRIGE : au-dela du plafond, le total reste exact", () => {
    // Avant : `lignes.length` valait 1000 et s'affichait « 1000 devis au
    // total » — un chiffre faux, plausible, et jamais signale.
    const r = resumerListe({ erreur: null, total: 1240, lignes: lignes(FENETRE_LISTE), nom: DEVIS });
    expect(r).toMatchObject({ etat: "pret", total: 1240, affichees: 1000, tronquee: true });
    expect(r.etat === "pret" && r.libelle)
      .toBe("1\u202f240 devis au total · les 1\u202f000 plus récents sont listés ci-dessous");
  });

  it("une troncature est toujours annoncee, jamais subie", () => {
    const r = resumerListe({ erreur: null, total: 5000, lignes: lignes(FENETRE_LISTE), nom: FACTURES });
    expect(r.etat === "pret" && r.tronquee).toBe(true);
    expect(r.etat === "pret" && r.libelle).toContain("plus récents sont listés");
  });

  it("le total exact vaut meme si aucune ligne n'a pu etre affichee", () => {
    // Fenetre vide mais total non nul : on ne pretend pas que la liste est vide.
    const r = resumerListe({ erreur: null, total: 12, lignes: [], nom: DEVIS });
    expect(r).toMatchObject({ etat: "pret", total: 12, affichees: 0, tronquee: true });
  });

  it("quand l'ecran offre une navigation, la troncature n'est plus repetee dans l'en-tete", () => {
    // Les commandes de pagination disent la position exacte (« devis 1 a 1 000
    // sur 1 240 ») : repeter l'information ici rendrait l'en-tete bavard.
    const r = resumerListe({
      erreur: null, total: 1240, lignes: lignes(FENETRE_LISTE), nom: DEVIS, navigable: true,
    });
    expect(r).toMatchObject({ etat: "pret", total: 1240, tronquee: true });
    expect(r.etat === "pret" && r.libelle).toBe("1 240 devis au total");
  });

  it("sans navigation, la phrase de troncature reste INDISPENSABLE", () => {
    // Une liste tronquee, sans moyen d'aller plus loin ET sans le dire, est
    // exactement le defaut d'origine. L'option ne doit pas pouvoir le ramener.
    const r = resumerListe({
      erreur: null, total: 1240, lignes: lignes(FENETRE_LISTE), nom: DEVIS, navigable: false,
    });
    expect(r.etat === "pret" && r.libelle).toContain("plus récents sont listés");
  });

  it("la fenetre demandee est celle qui etait subie : aucune ligne perdue", () => {
    // Garde-fou de non-regression : reduire FENETRE_LISTE retirerait des lignes
    // a des artisans qui les voyaient hier.
    expect(FENETRE_LISTE).toBeGreaterThanOrEqual(1000);
  });
});
