import { describe, it, expect } from "vitest";
import {
  buildPrixObservations,
  normalizeDescription,
  type PrixObservation,
} from "@/lib/devis/prix-observations";
import type { DevisContenu, LigneDevis } from "@/types/devis";

/** Fabrique une ligne de devis complète (total_ht non utilisé par le diff de prix). */
function ligne(partial: Partial<LigneDevis>): LigneDevis {
  return {
    description: "Pose placo BA13",
    quantite: 10,
    unite: "m²",
    prix_unitaire_ht: 25,
    tva: 10,
    total_ht: 250,
    ...partial,
  } as LigneDevis;
}

function contenu(lignes: LigneDevis[]): Pick<DevisContenu, "lignes"> {
  return { lignes };
}

describe("normalizeDescription", () => {
  it("met en minuscules, enlève les accents et compacte les espaces", () => {
    // Arrange / Act
    const out = normalizeDescription("  Pose  Placo  BA13 déço  ");
    // Assert
    expect(out).toBe("pose placo ba13 deco");
  });
});

describe("buildPrixObservations", () => {
  it("sans proposition IA : prix_ia null, non édité, écart null", () => {
    // Arrange
    const validated = contenu([ligne({ prix_unitaire_ht: 30 })]);
    // Act
    const obs = buildPrixObservations(validated, null, "generation");
    // Assert
    expect(obs).toHaveLength(1);
    expect(obs[0].prix_ia_ht).toBeNull();
    expect(obs[0].edite).toBe(false);
    expect(obs[0].ecart_pct).toBeNull();
    expect(obs[0].prix_unitaire_ht).toBe(30);
    expect(obs[0].source).toBe("generation");
  });

  it("proposition identique : non édité, écart 0", () => {
    // Arrange
    const proposition = contenu([ligne({ prix_unitaire_ht: 25 })]);
    const validated = contenu([ligne({ prix_unitaire_ht: 25 })]);
    // Act
    const obs = buildPrixObservations(validated, proposition, "generation");
    // Assert
    expect(obs[0].prix_ia_ht).toBe(25);
    expect(obs[0].edite).toBe(false);
    expect(obs[0].ecart_pct).toBe(0);
  });

  it("prix corrigé par l'artisan : édité, écart calculé", () => {
    // Arrange — l'IA proposait 20, l'artisan met 25 (+25 %)
    const proposition = contenu([ligne({ prix_unitaire_ht: 20 })]);
    const validated = contenu([ligne({ prix_unitaire_ht: 25 })]);
    // Act
    const obs = buildPrixObservations(validated, proposition, "generation");
    // Assert
    expect(obs[0].prix_ia_ht).toBe(20);
    expect(obs[0].edite).toBe(true);
    expect(obs[0].ecart_pct).toBe(25);
  });

  it("un écart au centime (≤ epsilon) n'est pas compté comme une édition", () => {
    // Arrange
    const proposition = contenu([ligne({ prix_unitaire_ht: 25 })]);
    const validated = contenu([ligne({ prix_unitaire_ht: 25.009 })]);
    // Act
    const obs = buildPrixObservations(validated, proposition, "generation");
    // Assert
    expect(obs[0].edite).toBe(false);
  });

  it("rapproche les lignes par libellé même si l'ordre change", () => {
    // Arrange
    const proposition = contenu([
      ligne({ description: "Pose placo", prix_unitaire_ht: 20 }),
      ligne({ description: "Enduit", prix_unitaire_ht: 15 }),
    ]);
    const validated = contenu([
      ligne({ description: "Enduit", prix_unitaire_ht: 18 }),
      ligne({ description: "Pose placo", prix_unitaire_ht: 20 }),
    ]);
    // Act
    const obs = buildPrixObservations(validated, proposition, "generation");
    // Assert — "Enduit" rapproché à 15 → édité (+20 %) ; "Pose placo" inchangé
    const enduit = obs.find((o) => o.description === "Enduit") as PrixObservation;
    const placo = obs.find((o) => o.description === "Pose placo") as PrixObservation;
    expect(enduit.prix_ia_ht).toBe(15);
    expect(enduit.edite).toBe(true);
    expect(enduit.ecart_pct).toBe(20);
    expect(placo.edite).toBe(false);
  });

  it("libellé renommé sans correspondance : prix_ia null, non édité", () => {
    // Arrange
    const proposition = contenu([ligne({ description: "Pose placo BA13", prix_unitaire_ht: 20 })]);
    const validated = contenu([ligne({ description: "Cloison sur ossature", prix_unitaire_ht: 28 })]);
    // Act
    const obs = buildPrixObservations(validated, proposition, "generation");
    // Assert
    expect(obs[0].prix_ia_ht).toBeNull();
    expect(obs[0].edite).toBe(false);
  });

  it("deux lignes de même libellé : chaque proposition n'est consommée qu'une fois", () => {
    // Arrange
    const proposition = contenu([
      ligne({ description: "Pose placo", prix_unitaire_ht: 20 }),
      ligne({ description: "Pose placo", prix_unitaire_ht: 22 }),
    ]);
    const validated = contenu([
      ligne({ description: "Pose placo", prix_unitaire_ht: 20 }),
      ligne({ description: "Pose placo", prix_unitaire_ht: 30 }),
    ]);
    // Act
    const obs = buildPrixObservations(validated, proposition, "generation");
    // Assert — la 1re rapprochée à 20 (inchangée), la 2de à 22 (éditée)
    expect(obs[0].prix_ia_ht).toBe(20);
    expect(obs[0].edite).toBe(false);
    expect(obs[1].prix_ia_ht).toBe(22);
    expect(obs[1].edite).toBe(true);
  });
});
