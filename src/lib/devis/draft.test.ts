import { describe, expect, it } from "vitest";
import {
  encodeDraft,
  decodeDraft,
  draftAgeLabel,
  DRAFT_TTL_MS,
} from "./draft";
import type { DevisContenu } from "@/types/devis";

const NOW = 1_800_000_000_000;

const devis: DevisContenu = {
  titre: "Rénovation salle de bain",
  description_travaux: "Dépose et pose complète",
  lignes: [
    {
      description: "Dépose ancienne installation",
      quantite: 1,
      unite: "forfait",
      prix_unitaire_ht: 180,
      tva: 10,
      total_ht: 180,
    },
  ],
  total_ht: 180,
  total_tva: 18,
  total_ttc: 198,
  validite_jours: 30,
};

describe("brouillon de devis", () => {
  it("fait l'aller-retour sans rien perdre", () => {
    const raw = encodeDraft(devis, devis, NOW);
    const back = decodeDraft(raw, NOW + 1000);

    expect(back).not.toBeNull();
    expect(back!.edited).toEqual(devis);
    expect(back!.proposition).toEqual(devis);
    expect(back!.savedAt).toBe(NOW);
  });

  it("conserve une proposition IA absente (devis saisi sans génération)", () => {
    const back = decodeDraft(encodeDraft(devis, null, NOW), NOW);
    expect(back!.proposition).toBeNull();
  });

  // Un stockage corrompu ne doit jamais casser la page ni afficher un devis
  // à moitié : on préfère repartir du formulaire vide.
  it("ignore un contenu illisible plutôt que de jeter", () => {
    expect(decodeDraft(null, NOW)).toBeNull();
    expect(decodeDraft("", NOW)).toBeNull();
    expect(decodeDraft("pas du json", NOW)).toBeNull();
    expect(decodeDraft("{}", NOW)).toBeNull();
    expect(decodeDraft('{"version":1,"savedAt":1,"edited":{}}', NOW)).toBeNull();
  });

  it("ignore un devis tronqué (aucune ligne)", () => {
    const tronque = JSON.stringify({
      version: 1,
      savedAt: NOW,
      proposition: null,
      edited: { ...devis, lignes: [] },
    });
    expect(decodeDraft(tronque, NOW)).toBeNull();
  });

  it("ignore une version de brouillon inconnue", () => {
    const ancien = JSON.stringify({
      version: 99,
      savedAt: NOW,
      proposition: null,
      edited: devis,
    });
    expect(decodeDraft(ancien, NOW)).toBeNull();
  });

  it("ne ressuscite pas un devis périmé", () => {
    const raw = encodeDraft(devis, null, NOW);
    expect(decodeDraft(raw, NOW + DRAFT_TTL_MS - 1000)).not.toBeNull();
    expect(decodeDraft(raw, NOW + DRAFT_TTL_MS + 1000)).toBeNull();
  });

  it("se méfie d'un horodatage dans le futur (horloge changée)", () => {
    const raw = encodeDraft(devis, null, NOW);
    expect(decodeDraft(raw, NOW - 60_000)).toBeNull();
  });
});

describe("draftAgeLabel", () => {
  it.each([
    [0, "à l’instant"],
    [30_000, "à l’instant"],
    [60_000, "il y a 1 minute"],
    [5 * 60_000, "il y a 5 minutes"],
    [60 * 60_000, "il y a 1 heure"],
    [3 * 60 * 60_000, "il y a 3 heures"],
  ])("%i ms → %s", (delta, attendu) => {
    expect(draftAgeLabel(NOW, NOW + delta)).toBe(attendu);
  });
});
