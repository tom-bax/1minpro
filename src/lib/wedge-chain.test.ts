import { describe, it, expect } from "vitest";
import { computeOnboardingStatus } from "@/lib/onboarding";
import { resolveImportedPrestations, type ParsedPrestation } from "@/lib/ai/import-prestations";
import { filterPrestationsByContext } from "@/lib/ai/catalogue-filter";
import {
  buildSystemPromptPlaquiste,
  type ArtisanContext,
} from "@/lib/ai/prompts";
import { computeTotals } from "@/lib/devis/totals";
import { determineTvaRate } from "@/lib/tva/rules";
import type { PrestationCatalogue } from "@/types/catalogue";

/**
 * Test d'INTÉGRATION du wedge « TES prix » — coud toute la chaîne et prouve son câblage :
 *   onboarding → import (résolution) → catalogue → filtre contextuel → prompt calibré → totaux.
 *
 * Seules les DEUX frontières IA sont simulées (non exécutables hors ligne, sans clé) :
 *   - la sortie brute du modèle à l'import (texte → structuré),
 *   - les lignes de devis renvoyées par le modèle à la génération.
 * Tout le reste est le vrai code de prod. Ce test verrouille les contrats entre étapes :
 * si quelqu'un casse l'injection du catalogue dans le prompt, le filtre, ou les totaux,
 * il casse ici.
 */

/** Simule la sauvegarde en base : ParsedPrestation → PrestationCatalogue. */
function toCatalogue(p: ParsedPrestation, i: number): PrestationCatalogue {
  return {
    id: `00000000-0000-0000-0000-00000000000${i}`,
    artisan_id: "00000000-0000-0000-0000-000000000000",
    nom: p.nom,
    categorie: p.categorie ?? null,
    description: null,
    unite: p.unite,
    temps_minutes_par_unite: p.temps_minutes_par_unite ?? null,
    prix_mo_unitaire_ht: p.prix_mo_unitaire_ht ?? null,
    materiaux_associes: [],
    actif: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

describe("Chaîne complète du wedge (onboarding → import → génération)", () => {
  it("un artisan qui importe sa grille chiffre ensuite sur SES prix, bout en bout", () => {
    // 1) Artisan neuf : pas prêt à chiffrer, prochaine étape = configurer.
    let onb = computeOnboardingStatus({ tauxHoraire: null, nbPrestations: 0, nbDevis: 0, siret: null });
    expect(onb.isReadyToQuote).toBe(false);
    expect(onb.doneCount).toBe(0);

    // 2) IMPORT — sortie brute du modèle simulée (formats sales) → résolution réelle.
    const rawFromModel = [
      { nom: "Cloison placo BA13 sur ossature", categorie: "Cloisons", unite: "m2", prix_texte: "32 €/m²" },
      { nom: "Doublage placo + isolant", categorie: "Doublage", unite: "M²", prix_mo_unitaire_ht: 48 },
      { nom: "Bande d'angle saillant", categorie: "Finitions", unite: "ML", prix_texte: "6,50 €/ml" },
    ];
    const { prestations, dropped } = resolveImportedPrestations(rawFromModel);
    expect(dropped).toBe(0);
    expect(prestations.map((p) => p.prix_mo_unitaire_ht)).toEqual([32, 48, 6.5]);
    expect(prestations.map((p) => p.unite)).toEqual(["m²", "m²", "ml"]);

    // 3) Sauvegarde simulée → catalogue de l'artisan.
    const catalogue = prestations.map(toCatalogue);

    // 4) Onboarding recalculé : catalogue non vide → PRÊT à chiffrer, même sans taux horaire.
    onb = computeOnboardingStatus({ tauxHoraire: null, nbPrestations: catalogue.length, nbDevis: 0, siret: null });
    expect(onb.isReadyToQuote).toBe(true);

    // 5) GÉNÉRATION — filtre contextuel + prompt calibré : le prompt PORTE les prix de l'artisan.
    const chantier = "Réfection des cloisons placo du séjour et doublage d'un mur";
    const filtered = filterPrestationsByContext(catalogue, chantier);
    const artisanCtx: ArtisanContext = {
      raisonSociale: "SARL Test",
      metier: "plaquiste",
      tauxHoraire: 0, // pas de taux : le calibrage doit quand même passer (prix explicites)
      margeMateriauxPct: 20,
      tvaSuggestion: determineTvaRate({
        typeBatiment: "logement_existant",
        typeTravaux: "renovation_standard",
      }),
    };
    const systemPrompt = buildSystemPromptPlaquiste(artisanCtx, { prestations: filtered });
    expect(systemPrompt).toContain("Cloison placo BA13 sur ossature");
    expect(systemPrompt).toContain("32"); // prix cloison de l'artisan injecté
    expect(systemPrompt).toContain("48"); // prix doublage de l'artisan injecté
    expect(systemPrompt).toContain("inventer de prix"); // garde-fou anti-prix générique

    // 6) Le modèle renvoie des lignes qui UTILISENT ces prix (sortie IA simulée) → totaux serveur.
    const lignesModele = [
      { description: "Cloison placo BA13 sur ossature", quantite: 20, unite: "m²" as const, prix_unitaire_ht: 32, tva: 10 as const },
      { description: "Doublage placo + isolant", quantite: 15, unite: "m²" as const, prix_unitaire_ht: 48, tva: 10 as const },
    ];
    const totals = computeTotals(lignesModele);
    // 20×32 + 15×48 = 640 + 720 = 1360 HT · TVA 10% = 136 · TTC = 1496
    expect(totals.total_ht).toBe(1360);
    expect(totals.total_tva).toBe(136);
    expect(totals.total_ttc).toBe(1496);

    // Invariant du wedge : chaque prix de ligne provient bien du catalogue de l'artisan.
    for (const l of totals.lignesWithTotals) {
      expect(catalogue.some((c) => c.prix_mo_unitaire_ht === l.prix_unitaire_ht)).toBe(true);
    }
  });
});
