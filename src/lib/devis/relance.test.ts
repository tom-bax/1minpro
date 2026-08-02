import { describe, it, expect } from "vitest";
import {
  shouldRelance,
  selectDevisToRelance,
  seuilRelanceIso,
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

  it("préserve l'ordre d'entrée — l'équité du cron en dépend", () => {
    // La route lit les devis triés du plus ancien envoi au plus récent, puis
    // s'arrête quand son budget de temps est épuisé. Si ce filtre réordonnait,
    // le reliquat ne serait plus « les plus récents » mais un sous-ensemble
    // arbitraire : certains devis pourraient n'être jamais relancés.
    const list = [
      envoyeIlYa(30, { relances_count: RELANCE_MAX }), // écarté
      envoyeIlYa(20),
      envoyeIlYa(1), // trop récent, écarté
      envoyeIlYa(10),
      envoyeIlYa(5),
    ];
    const retenus = selectDevisToRelance(list, NOW);
    const anciennete = retenus.map((d) => d.envoye_le);
    expect(anciennete).toEqual([...anciennete].sort()); // du plus ancien au plus récent
  });
});

describe("seuilRelanceIso — pré-filtre SQL du cron", () => {
  it("recule exactement du délai de relance", () => {
    expect(seuilRelanceIso(NOW)).toBe("2026-06-28T09:00:00.000Z"); // 2 juillet − 4 jours
  });

  it("accepte ce que shouldRelance accepte, à la frontière", () => {
    // Le pré-filtre garde `envoye_le <= seuil` : un devis envoyé pile au seuil
    // doit être relancé. Un pré-filtre décalé d'un jour retarderait toutes les
    // relances sans que rien ne le signale.
    const seuil = seuilRelanceIso(NOW);
    const pileAuSeuil = envoyeIlYa(RELANCE_DELAI_JOURS);
    expect(pileAuSeuil.envoye_le! <= seuil).toBe(true);
    expect(shouldRelance(pileAuSeuil, NOW)).toBe(true);
  });

  it("produit une valeur insérable telle quelle dans un filtre `or` PostgREST", () => {
    // Le cron l'interpole dans `derniere_relance_le.is.null,derniere_relance_le.lte.<seuil>`.
    // Une virgule ou une parenthèse dans la valeur y couperait l'expression : la
    // requête partirait mal formée et le cron ne relancerait plus RIEN, en
    // rendant un simple « Lecture des devis échouée ».
    const seuil = seuilRelanceIso(NOW);
    expect(seuil).toMatch(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/);
    expect(seuil).not.toMatch(/[,()"']/);
  });

  it("écarte ce que shouldRelance écarte, à la frontière", () => {
    const seuil = seuilRelanceIso(NOW);
    const unPeuTropRecent = envoyeIlYa(RELANCE_DELAI_JOURS - 1);
    expect(unPeuTropRecent.envoye_le! <= seuil).toBe(false);
    expect(shouldRelance(unPeuTropRecent, NOW)).toBe(false);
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

describe("lien de partage coupé", () => {
  it("ne relance plus un devis dont l'artisan a révoqué le lien", () => {
    // Le rappel mènerait à une page qui refuse l'accès : le client reçoit un
    // email de l'artisan pointant vers un lien mort.
    const revoque = envoyeIlYa(10, { share_token: null, share_expires_at: null });
    expect(shouldRelance(revoque, NOW)).toBe(false);
  });

  it("relance normalement quand le jeton n'est pas renseigné dans le candidat", () => {
    // `undefined` ≠ `null` : les appelants qui ne sélectionnent pas la colonne
    // ne doivent pas voir toutes leurs relances disparaître.
    const sansChamp = envoyeIlYa(10);
    expect(sansChamp.share_token).toBeUndefined();
    expect(shouldRelance(sansChamp, NOW)).toBe(true);
  });
});
