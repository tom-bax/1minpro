import { describe, it, expect } from "vitest";
import {
  verdictDependance,
  verdictFuiteAnon,
  agregerFuites,
  TABLES_SENSIBLES,
  SANTE,
} from "./verdict-sante.mjs";

const URL_PROD = "https://irzihylsnarurafaqrwx.supabase.co";

describe("verdictDependance", () => {
  it("détecte LE défaut du 25 août : la base est hors service", () => {
    // Le site répondait 200 partout, déploiement READY, zéro erreur runtime —
    // et aucune connexion n'était possible.
    const v = verdictDependance({ url: URL_PROD, resout: false, code: 0 });
    expect(v.sante).toBe(SANTE.INEXISTANT);
    expect(v.detail).toContain("irzihylsnarurafaqrwx.supabase.co");
  });

  /**
   * Le message doit nommer la PAUSE, et ne pas affirmer la suppression.
   *
   * Ce test remplace une assertion qui exigeait `/n'existe plus/` — autrement
   * dit qui IMPOSAIT la formulation trompeuse. Un nom d'hôte qui ne résout plus
   * veut dire, sur un plan gratuit, « projet endormi » neuf fois sur dix ; la
   * suppression n'arrive pas toute seule. La formulation d'avant a fait
   * conclure à une suppression, et cette conclusion a tenu plusieurs jours.
   *
   * Un message d'erreur est une pièce du produit : quand il désigne la mauvaise
   * cause, il coûte plus cher que l'absence de message.
   */
  it("nomme la mise en pause sans affirmer la suppression", () => {
    const v = verdictDependance({ url: URL_PROD, resout: false, code: 0 });
    expect(v.detail).toMatch(/PAUSE/i);
    expect(v.detail).not.toMatch(/n'existe plus/);
  });

  it("accepte 401 — c'est la réponse NORMALE de PostgREST sans clé", () => {
    // Exiger 200 ferait échouer une base en parfaite santé : le contrôle
    // crierait au loup et finirait ignoré.
    expect(verdictDependance({ url: URL_PROD, resout: true, code: 401 }).sante).toBe(SANTE.OK);
  });

  it("signale un hôte vivant mais en panne", () => {
    expect(verdictDependance({ url: URL_PROD, resout: true, code: 503 }).sante).toBe(
      SANTE.INJOIGNABLE
    );
    expect(verdictDependance({ url: URL_PROD, resout: true, code: 0 }).sante).toBe(
      SANTE.INJOIGNABLE
    );
  });

  it("distingue « URL absente du bundle » de « base en panne »", () => {
    // Les deux donnent un produit inutilisable, mais pas le même geste :
    // l'une est une variable non déployée, l'autre une base morte.
    const v = verdictDependance({ url: null, resout: false, code: 0 });
    expect(v.sante).toBe(SANTE.INTROUVABLE);
    expect(v.sante).not.toBe(SANTE.INEXISTANT);
  });

  it("n'affiche que le nom d'hôte, jamais l'URL complète avec ses paramètres", () => {
    const v = verdictDependance({ url: URL_PROD + "/rest/v1/?apikey=xyz", resout: true, code: 401 });
    expect(v.detail).not.toContain("apikey");
  });
});

describe("verdictFuiteAnon", () => {
  it("annonce la fuite quand des devis sortent sans authentification", () => {
    const v = verdictFuiteAnon({ code: 200, lignes: 1 });
    expect(v.fuite).toBe("ouverte");
    expect(v.detail).toMatch(/SANS authentification/);
  });

  it("conclut « fermé » sur une liste vide ou un refus", () => {
    expect(verdictFuiteAnon({ code: 200, lignes: 0 }).fuite).toBe("ferme");
    expect(verdictFuiteAnon({ code: 401, lignes: 0 }).fuite).toBe("ferme");
    expect(verdictFuiteAnon({ code: 403, lignes: 0 }).fuite).toBe("ferme");
  });

  it("ne conclut JAMAIS « fermé » d'un silence", () => {
    // C'est la règle du dépôt : une erreur n'est pas un zéro. Une base morte
    // ne prouve pas que la policy est saine — elle prouve qu'on ne sait pas.
    for (const code of [0, 500, 502, 503]) {
      expect(verdictFuiteAnon({ code, lignes: 0 }).fuite, `code ${code}`).toBe("indetermine");
    }
  });

  it("reste indéterminé sur une réponse inattendue plutôt que d'inventer", () => {
    expect(verdictFuiteAnon({ code: 418, lignes: 0 }).fuite).toBe("indetermine");
  });
});

describe("agregerFuites", () => {
  const ferme = { fuite: "ferme", detail: "" };
  const ouverte = { fuite: "ouverte", detail: "" };
  const inconnu = { fuite: "indetermine", detail: "" };

  it("conclut « fermé » quand aucune table sensible n'est lisible", () => {
    const v = agregerFuites({ devis: ferme, clients: ferme, profiles: ferme });
    expect(v.fuite).toBe("ferme");
    expect(v.detail).toContain("3 tables");
  });

  it("suffit d'UNE table qui fuit, et la nomme", () => {
    // Sonder la seule table `devis` laisserait passer une policy trop
    // permissive sur `clients`, qui porte les coordonnées du client final.
    const v = agregerFuites({ devis: ferme, clients: ouverte, profiles: ferme });
    expect(v.fuite).toBe("ouverte");
    expect(v.detail).toContain("clients");
    expect(v.detail).not.toContain("devis");
  });

  it("ne compense JAMAIS une mesure manquante par des mesures réussies", () => {
    // Neuf silences valent zéro preuve : c'est la règle du dépôt appliquée à
    // l'agrégation elle-même.
    const v = agregerFuites({ devis: ferme, clients: ferme, factures: inconnu });
    expect(v.fuite).toBe("indetermine");
    expect(v.detail).toContain("factures");
  });

  it("donne la priorité à une fuite avérée sur une mesure manquante", () => {
    // Une fuite constatée est un fait ; l'indétermination ne l'annule pas.
    expect(agregerFuites({ a: ouverte, b: inconnu }).fuite).toBe("ouverte");
  });

  it("refuse de conclure sur zéro table sondée", () => {
    expect(agregerFuites({}).fuite).toBe("indetermine");
    expect(agregerFuites(undefined).fuite).toBe("indetermine");
  });

  it("couvre les tables qui portent des données d'artisan ou de client", () => {
    for (const t of ["devis", "clients", "profiles", "factures"]) {
      expect(TABLES_SENSIBLES, t).toContain(t);
    }
  });
});
