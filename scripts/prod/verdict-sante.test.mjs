import { describe, it, expect } from "vitest";
import { verdictDependance, verdictFuiteAnon, SANTE } from "./verdict-sante.mjs";

const URL_PROD = "https://irzihylsnarurafaqrwx.supabase.co";

describe("verdictDependance", () => {
  it("détecte LE défaut du 25 août : le projet n'existe plus", () => {
    // Le site répondait 200 partout, déploiement READY, zéro erreur runtime —
    // et aucune connexion n'était possible.
    const v = verdictDependance({ url: URL_PROD, resout: false, code: 0 });
    expect(v.sante).toBe(SANTE.INEXISTANT);
    expect(v.detail).toContain("irzihylsnarurafaqrwx.supabase.co");
    expect(v.detail).toMatch(/n'existe plus/);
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
