import { describe, it, expect } from "vitest";
import {
  buildSystemPromptPlaquiste,
  type ArtisanContext,
  type CatalogueContext,
} from "@/lib/ai/prompts";
import { determineTvaRate } from "@/lib/tva/rules";
import type { PrestationCatalogue } from "@/types/catalogue";

function presta(over: Partial<PrestationCatalogue>): PrestationCatalogue {
  return {
    id: "00000000-0000-0000-0000-000000000000",
    artisan_id: "00000000-0000-0000-0000-000000000000",
    nom: "Pose placo BA13",
    categorie: "Cloisons",
    description: null,
    unite: "m²",
    temps_minutes_par_unite: null,
    prix_mo_unitaire_ht: null,
    materiaux_associes: [],
    actif: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...over,
  };
}

const artisan = (taux: number): ArtisanContext => ({
  raisonSociale: "Test SARL",
  metier: "plaquiste",
  tauxHoraire: taux,
  margeMateriauxPct: 20,
  tvaSuggestion: determineTvaRate({
    typeBatiment: "logement_existant",
    typeTravaux: "renovation_standard",
  }),
});

describe("buildSystemPromptPlaquiste — calibrage sur les prix du catalogue", () => {
  it("reprend le prix explicite d'une prestation MÊME sans taux horaire (taux=0)", () => {
    // Régression : un catalogue importé (prix explicites) doit calibrer le devis
    // même si l'artisan n'a pas renseigné son taux horaire.
    const cat: CatalogueContext = { prestations: [presta({ prix_mo_unitaire_ht: 24.5 })] };
    const p = buildSystemPromptPlaquiste(artisan(0), cat);
    expect(p).toContain("24.5");
    expect(p).toContain("Pose placo BA13");
  });

  it("affiche « prix à définir » (jamais 0€) pour une prestation à temps sans prix ni taux", () => {
    const cat: CatalogueContext = {
      prestations: [presta({ temps_minutes_par_unite: 20, prix_mo_unitaire_ht: null })],
    };
    const p = buildSystemPromptPlaquiste(artisan(0), cat);
    expect(p).toContain("prix à définir");
    expect(p).not.toContain("0€HT");
  });

  it("calcule le prix MO via le taux horaire quand il est renseigné", () => {
    const cat: CatalogueContext = {
      prestations: [presta({ temps_minutes_par_unite: 60, prix_mo_unitaire_ht: null })],
    };
    const p = buildSystemPromptPlaquiste(artisan(45), cat); // 45 €/h × 60 min = 45 €
    expect(p).toContain("45€HT");
  });
});
