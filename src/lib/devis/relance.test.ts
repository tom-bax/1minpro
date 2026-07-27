import { describe, it, expect } from "vitest";
import {
  shouldRelance,
  selectDevisToRelance,
  RELANCE_DELAI_JOURS,
  RELANCE_MAX,
  type RelanceCandidate,
} from "./relance";

const NOW = new Date("2026-07-02T09:00:00Z");

/** Devis envoyé il y a `jours`, jamais relancé, lien valide 30j. */
function envoyeIlYa(jours: number, over: Partial<RelanceCandidate> = {}): RelanceCandidate {
  const envoye = new Date(NOW.getTime() - jours * 86400_000).toISOString();
  return {
    statut: "envoye",
    envoye_le: envoye,
    share_expires_at: new Date(NOW.getTime() + 20 * 86400_000).toISOString(),
    relances_count: 0,
    derniere_relance_le: null,
    ...over,
  };
}

describe("shouldRelance", () => {
  it("relance un devis envoyé au-delà du délai, jamais relancé", () => {
    expect(shouldRelance(envoyeIlYa(RELANCE_DELAI_JOURS), NOW)).toBe(true);
    expect(shouldRelance(envoyeIlYa(RELANCE_DELAI_JOURS + 10), NOW)).toBe(true);
  });

  it("ne relance pas avant le délai", () => {
    expect(shouldRelance(envoyeIlYa(RELANCE_DELAI_JOURS - 1), NOW)).toBe(false);
  });

  it("ne relance jamais un devis accepté ou refusé", () => {
    expect(shouldRelance(envoyeIlYa(10, { statut: "accepte" }), NOW)).toBe(false);
    expect(shouldRelance(envoyeIlYa(10, { statut: "refuse" }), NOW)).toBe(false);
    expect(shouldRelance(envoyeIlYa(10, { statut: "brouillon" }), NOW)).toBe(false);
  });

  it("ne relance pas au-delà du plafond", () => {
    expect(shouldRelance(envoyeIlYa(30, { relances_count: RELANCE_MAX }), NOW)).toBe(false);
    expect(shouldRelance(envoyeIlYa(30, { relances_count: RELANCE_MAX + 5 }), NOW)).toBe(false);
  });

  it("ne relance pas un lien de partage expiré", () => {
    const expired = new Date(NOW.getTime() - 86400_000).toISOString();
    expect(shouldRelance(envoyeIlYa(10, { share_expires_at: expired }), NOW)).toBe(false);
  });

  it("compte le délai depuis la dernière relance, pas depuis l'envoi", () => {
    // Envoyé il y a 20j mais relancé hier → pas encore le moment.
    const relanceHier = new Date(NOW.getTime() - 1 * 86400_000).toISOString();
    expect(
      shouldRelance(envoyeIlYa(20, { relances_count: 1, derniere_relance_le: relanceHier }), NOW)
    ).toBe(false);

    // Envoyé il y a 20j, relancé il y a RELANCE_DELAI_JOURS → à relancer.
    const relanceAvant = new Date(NOW.getTime() - RELANCE_DELAI_JOURS * 86400_000).toISOString();
    expect(
      shouldRelance(envoyeIlYa(20, { relances_count: 1, derniere_relance_le: relanceAvant }), NOW)
    ).toBe(true);
  });

  it("ignore un devis sans date d'envoi", () => {
    expect(shouldRelance(envoyeIlYa(10, { envoye_le: null }), NOW)).toBe(false);
  });
});

describe("selectDevisToRelance", () => {
  it("ne retient que les devis éligibles", () => {
    const list: RelanceCandidate[] = [
      envoyeIlYa(RELANCE_DELAI_JOURS + 1), // ✓
      envoyeIlYa(1), // trop récent
      envoyeIlYa(10, { statut: "accepte" }), // abouti
      envoyeIlYa(10, { relances_count: RELANCE_MAX }), // plafonné
    ];
    expect(selectDevisToRelance(list, NOW)).toHaveLength(1);
  });
});

describe("cycle de relance après un renvoi manuel", () => {
  const NOW = new Date("2026-07-20T10:00:00.000Z");
  const ilYaJours = (n: number) =>
    new Date(NOW.getTime() - n * 24 * 60 * 60 * 1000).toISOString();

  const devisEpuise = {
    statut: "envoye",
    envoye_le: ilYaJours(30),
    share_expires_at: new Date(NOW.getTime() + 86_400_000).toISOString(),
    relances_count: RELANCE_MAX,
    derniere_relance_le: ilYaJours(10),
  };

  it("un devis ayant épuisé ses relances n'est plus relancé", () => {
    expect(shouldRelance(devisEpuise, NOW)).toBe(false);
  });

  it("après un renvoi (compteur remis à zéro), les relances repartent", () => {
    // C'est exactement l'état écrit par shareDevis lors d'un (ré)envoi :
    // envoye_le rafraîchi, relances_count = 0, derniere_relance_le = null.
    const apresRenvoi = {
      ...devisEpuise,
      envoye_le: ilYaJours(10),
      relances_count: 0,
      derniere_relance_le: null,
    };
    expect(shouldRelance(apresRenvoi, NOW)).toBe(true);
  });

  it("sans remise à zéro, le renvoi seul ne suffirait pas (régression protégée)", () => {
    const renvoiSansReset = { ...devisEpuise, envoye_le: ilYaJours(10) };
    expect(shouldRelance(renvoiSansReset, NOW)).toBe(false);
  });
});
