import { describe, it, expect } from "vitest";
import { applyOverridesToCatalogue } from "./learned-prices";
import { buildDemoDevis } from "./generator";
import { getTrade } from "./trades";

const FIXED = new Date(2026, 5, 1, 12, 0, 0);

describe("applyOverridesToCatalogue", () => {
  it("remplace uniquement les prix surchargés", () => {
    const cat = applyOverridesToCatalogue("plombier", { "PL-WC": 590 });
    const wc = cat.find((i) => i.ref === "PL-WC");
    const douche = cat.find((i) => i.ref === "PL-DIT");
    const original = getTrade("plombier")!.catalogue.find((i) => i.ref === "PL-DIT")!;
    expect(wc?.prix_ht).toBe(590);
    expect(douche?.prix_ht).toBe(original.prix_ht); // inchangé
  });

  it("renvoie [] pour un métier inconnu", () => {
    expect(applyOverridesToCatalogue("inconnu", {})).toEqual([]);
  });
});

describe("buildDemoDevis avec priceOverrides", () => {
  it("utilise le prix personnalisé sur la ligne concernée", () => {
    const ref = buildDemoDevis("plombier", "rénovation salle de bain 6 m² WC suspendu", {
      now: FIXED,
    });
    const wcRef = ref.contenu.lignes.find((l) => /wc/i.test(l.description));
    expect(wcRef?.prix_unitaire_ht).toBe(650); // défaut catalogue

    const custom = buildDemoDevis("plombier", "rénovation salle de bain 6 m² WC suspendu", {
      now: FIXED,
      priceOverrides: { "PL-WC": 590 },
    });
    const wcCustom = custom.contenu.lignes.find((l) => /wc/i.test(l.description));
    expect(wcCustom?.prix_unitaire_ht).toBe(590);
    // Le total doit refléter la baisse de prix.
    expect(custom.contenu.total_ttc).toBeLessThan(ref.contenu.total_ttc);
  });

  it("reste déterministe avec overrides", () => {
    const a = buildDemoDevis("electricien", "mise aux normes tableau 70 m²", {
      now: FIXED,
      priceOverrides: { "EL-TAB": 1700 },
    });
    const b = buildDemoDevis("electricien", "mise aux normes tableau 70 m²", {
      now: FIXED,
      priceOverrides: { "EL-TAB": 1700 },
    });
    expect(a).toEqual(b);
    const tab = a.contenu.lignes.find((l) => /tableau/i.test(l.description));
    expect(tab?.prix_unitaire_ht).toBe(1700);
  });
});
