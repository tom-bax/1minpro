import { describe, it, expect } from "vitest";
import { extractKeywords, filterPrestationsByContext } from "@/lib/ai/catalogue-filter";
import type { PrestationCatalogue } from "@/types/catalogue";

function presta(nom: string, categorie: string | null): PrestationCatalogue {
  return {
    id: "00000000-0000-0000-0000-000000000000",
    artisan_id: "00000000-0000-0000-0000-000000000000",
    nom,
    categorie,
    description: null,
    unite: "m²",
    temps_minutes_par_unite: null,
    prix_mo_unitaire_ht: 10,
    materiaux_associes: [],
    actif: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

/** Catalogue de 12 prestations sur 3 catégories (> seuil de filtrage). */
function grosCatalogue(): PrestationCatalogue[] {
  const mk = (cat: string) =>
    ["A", "B", "C", "D"].map((s) => presta(`${cat} ${s}`, `${cat}s`));
  return [...mk("Cloison"), ...mk("Plafond"), ...mk("Isolation")];
}

describe("extractKeywords", () => {
  it("garde les mots significatifs, retire stopwords/mots courts, stemme le pluriel", () => {
    const kw = extractKeywords("Réfection des cloisons et du plafond");
    expect(kw).toContain("cloison"); // pluriel stemmé
    expect(kw).toContain("plafond");
    expect(kw).not.toContain("des");
    expect(kw).not.toContain("du");
    expect(kw).not.toContain("travaux"); // stopword métier
  });

  it("déduplique", () => {
    expect(extractKeywords("cloison cloison cloison")).toEqual(["cloison"]);
  });
});

describe("filterPrestationsByContext", () => {
  it("laisse un petit catalogue intact (injection déjà bon marché)", () => {
    const petit = [presta("Cloison A", "Cloisons"), presta("Plafond A", "Plafonds")];
    expect(filterPrestationsByContext(petit, "isolation combles")).toEqual(petit);
  });

  it("ne garde que les prestations pertinentes sur un gros catalogue", () => {
    const res = filterPrestationsByContext(grosCatalogue(), "réfection des cloisons du séjour");
    expect(res).toHaveLength(4);
    expect(res.every((p) => p.categorie === "Cloisons")).toBe(true);
  });

  it("matche par catégorie, insensible casse/accents", () => {
    const res = filterPrestationsByContext(grosCatalogue(), "ISOLATION des combles");
    expect(res).toHaveLength(4);
    expect(res.every((p) => p.categorie === "Isolations")).toBe(true);
  });

  it("repasse tout le catalogue si aucun mot-clé ne matche (fallback anti-agressif)", () => {
    const cat = grosCatalogue();
    expect(filterPrestationsByContext(cat, "bonjour merci")).toHaveLength(cat.length);
  });

  it("repasse tout si la description est vide", () => {
    const cat = grosCatalogue();
    expect(filterPrestationsByContext(cat, "")).toHaveLength(cat.length);
  });
});
