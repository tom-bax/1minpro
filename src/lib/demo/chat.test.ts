import { describe, it, expect } from "vitest";
import { applyNaturalEdit, findLineIndex, findCatalogueItem } from "./chat";
import { buildDemoDevis } from "./generator";

const FIXED = new Date(2026, 5, 1, 12, 0, 0);

// Devis plombier de référence : rénovation SDB → dépose + douche + WC + vasque + ... + MO
function devisPlombier() {
  return buildDemoDevis(
    "plombier",
    "Rénovation salle de bain 6 m² : douche à l'italienne, WC suspendu, meuble vasque, baignoire",
    { now: FIXED }
  ).contenu;
}

describe("findLineIndex", () => {
  it("retrouve une ligne par un mot du libellé", () => {
    const c = devisPlombier();
    const idx = findLineIndex(c.lignes, "la baignoire");
    expect(idx).toBeGreaterThanOrEqual(0);
    expect(c.lignes[idx].description.toLowerCase()).toContain("baignoire");
  });
  it("renvoie -1 si rien ne correspond", () => {
    const c = devisPlombier();
    expect(findLineIndex(c.lignes, "panneau solaire photovoltaïque")).toBe(-1);
  });
});

describe("findCatalogueItem", () => {
  it("trouve une prestation du métier", () => {
    expect(findCatalogueItem("electricien", "ajoute 2 prises")?.ref).toBe("EL-PRI");
  });
  it("renvoie undefined hors catalogue", () => {
    expect(findCatalogueItem("electricien", "une piscine")).toBeUndefined();
  });
});

describe("applyNaturalEdit — suppression", () => {
  it("enlève la baignoire et baisse le total", () => {
    const c = devisPlombier();
    const r = applyNaturalEdit(c, "enlève la baignoire", "plombier");
    expect(r.applied).toBe(true);
    expect(r.contenu.lignes.some((l) => /baignoire/i.test(l.description))).toBe(false);
    expect(r.contenu.total_ttc).toBeLessThan(c.total_ttc);
  });
});

describe("applyNaturalEdit — ajout depuis catalogue", () => {
  it("ajoute 2 prises au devis électricien avec le prix catalogue", () => {
    const c = buildDemoDevis("electricien", "mise aux normes tableau 70 m²", { now: FIXED }).contenu;
    const before = c.lignes.length;
    const r = applyNaturalEdit(c, "ajoute 2 prises", "electricien");
    expect(r.applied).toBe(true);
    expect(r.contenu.lignes.length).toBe(before + 1);
    // Cible la ligne AJOUTÉE (le devis de base peut déjà contenir une ligne « prise »).
    const prise = r.contenu.lignes.find(
      (l) => /prise/i.test(l.description) && l.quantite === 2
    );
    expect(prise).toBeDefined();
    expect(prise?.prix_unitaire_ht).toBe(75);
  });
});

describe("applyNaturalEdit — remise", () => {
  it("applique une remise en pourcentage", () => {
    const c = devisPlombier();
    const r = applyNaturalEdit(c, "fais une remise de 10 %", "plombier");
    expect(r.applied).toBe(true);
    // ~10% de baisse sur le HT
    expect(r.contenu.total_ht).toBeCloseTo(c.total_ht * 0.9, 0);
  });
  it("applique une remise en euros", () => {
    const c = devisPlombier();
    const r = applyNaturalEdit(c, "remise de 200 €", "plombier");
    expect(r.applied).toBe(true);
    expect(r.contenu.total_ht).toBeLessThan(c.total_ht);
  });
});

describe("applyNaturalEdit — TVA", () => {
  it("passe tout le devis en TVA 20", () => {
    const c = devisPlombier();
    const r = applyNaturalEdit(c, "passe tout en TVA 20", "plombier");
    expect(r.applied).toBe(true);
    expect(r.contenu.lignes.every((l) => l.tva === 20)).toBe(true);
  });
});

describe("applyNaturalEdit — quantité & prix", () => {
  it("modifie la quantité d'une ligne", () => {
    const c = buildDemoDevis("menuisier", "remplacement de 2 fenêtres PVC", { now: FIXED }).contenu;
    const r = applyNaturalEdit(c, "passe les fenêtres à 5", "menuisier");
    expect(r.applied).toBe(true);
    const fen = r.contenu.lignes.find((l) => /fen[êe]tre/i.test(l.description));
    expect(fen?.quantite).toBe(5);
  });
  it("modifie le prix unitaire d'une ligne", () => {
    const c = devisPlombier();
    const r = applyNaturalEdit(c, "le prix du WC à 590", "plombier");
    expect(r.applied).toBe(true);
    const wc = r.contenu.lignes.find((l) => /wc/i.test(l.description));
    expect(wc?.prix_unitaire_ht).toBe(590);
  });
});

describe("applyNaturalEdit — conditions", () => {
  it("change la validité", () => {
    const c = devisPlombier();
    const r = applyNaturalEdit(c, "validité 45 jours", "plombier");
    expect(r.applied).toBe(true);
    expect(r.contenu.validite_jours).toBe(45);
  });
});

describe("applyNaturalEdit — commandes composées", () => {
  it("enchaîne suppression + remise dans une seule phrase", () => {
    const c = devisPlombier();
    const r = applyNaturalEdit(c, "enlève la baignoire et fais une remise de 10 %", "plombier");
    expect(r.ops.length).toBe(2);
    expect(r.contenu.lignes.some((l) => /baignoire/i.test(l.description))).toBe(false);
  });
});

describe("applyNaturalEdit — robustesse", () => {
  it("ne change rien et renvoie une aide si incompris", () => {
    const c = devisPlombier();
    const r = applyNaturalEdit(c, "raconte-moi une blague", "plombier");
    expect(r.applied).toBe(false);
    expect(r.contenu).toEqual(c);
    expect(r.reply.length).toBeGreaterThan(0);
  });
  it("ne lève jamais d'erreur sur une entrée vide", () => {
    const c = devisPlombier();
    expect(() => applyNaturalEdit(c, "", "plombier")).not.toThrow();
  });
});
