import { describe, it, expect } from "vitest";
import {
  verifierOffreStripe,
  resumerDivergences,
  COMPORTEMENT_ATTENDU,
  CENTIMES_ATTENDUS,
  type PrixStripe,
} from "./offre-stripe";
import { PRO_PRICE_EUR, PRO_PRICE_BASIS } from "./plan";

/** Prix Stripe conforme à l'offre affichée — point de départ de chaque cas. */
const conforme = (): PrixStripe => ({
  unit_amount: CENTIMES_ATTENDUS,
  currency: "eur",
  tax_behavior: COMPORTEMENT_ATTENDU,
  recurring: { interval: "month", interval_count: 1 },
  active: true,
});

const divergencesDe = (p: Partial<PrixStripe>) => {
  const v = verifierOffreStripe({ ...conforme(), ...p });
  return v.coherent ? [] : v.divergences;
};

describe("ancrage sur l'offre affichee", () => {
  it("le montant attendu suit plan.ts, il n'est pas recopie a la main", () => {
    // Recopier « 2900 » ici en ferait sa propre preuve : le test passerait meme
    // si l'offre affichee changeait. Il est DERIVE de la source unique.
    expect(CENTIMES_ATTENDUS).toBe(Math.round(PRO_PRICE_EUR * 100));
  });

  it("le comportement fiscal attendu suit la base de taxation affichee", () => {
    expect(COMPORTEMENT_ATTENDU).toBe(PRO_PRICE_BASIS === "HT" ? "exclusive" : "inclusive");
  });
});

describe("verifierOffreStripe — un prix conforme passe", () => {
  it("accepte le prix qui correspond a l'offre affichee", () => {
    expect(verifierOffreStripe(conforme())).toEqual({ coherent: true });
  });

  it("tolere un interval_count absent, tant que la periodicite est mensuelle", () => {
    expect(verifierOffreStripe({ ...conforme(), recurring: { interval: "month", interval_count: null } }))
      .toEqual({ coherent: true });
  });

  it("tolere une devise en majuscules", () => {
    expect(verifierOffreStripe({ ...conforme(), currency: "EUR" })).toEqual({ coherent: true });
  });
});

describe("verifierOffreStripe — LE defaut a ~17 % de recette", () => {
  it("refuse un tarif taxes incluses quand l'offre est affichee HT", () => {
    const d = divergencesDe({ tax_behavior: "inclusive" });
    expect(d).toHaveLength(1);
    expect(d[0].champ).toBe("tax_behavior");
    expect(d[0].consequence).toContain("17 %");
  });

  it("refuse un tarif dont la base de taxation n'est pas reglee", () => {
    // `unspecified` n'est pas « probablement bon » : c'est une ambiguite, et
    // c'est precisement l'ambiguite qui coute la recette.
    const d = divergencesDe({ tax_behavior: "unspecified" });
    expect(d).toHaveLength(1);
    expect(d[0].trouve).toBe("unspecified");
  });

  it("refuse un tarif sans base de taxation du tout", () => {
    const d = divergencesDe({ tax_behavior: null });
    expect(d).toHaveLength(1);
    expect(d[0].trouve).toBe("non réglé");
  });
});

describe("verifierOffreStripe — tout ce qui ferait payer autre chose", () => {
  it("refuse un montant different de celui affiche", () => {
    const d = divergencesDe({ unit_amount: 1900 });
    expect(d).toHaveLength(1);
    expect(d[0].champ).toBe("unit_amount");
    expect(d[0].trouve).toContain("19,00 €");
    expect(d[0].consequence).toContain("montant différent de celui qui lui a été annoncé");
  });

  it("refuse un tarif sans montant fixe (tarification a l'usage)", () => {
    const d = divergencesDe({ unit_amount: null });
    expect(d.map((x) => x.champ)).toContain("unit_amount");
    expect(d[0].trouve).toBe("aucun montant fixe");
  });

  it("refuse une autre devise", () => {
    const d = divergencesDe({ currency: "usd" });
    expect(d).toHaveLength(1);
    expect(d[0].champ).toBe("currency");
  });

  it("refuse un paiement unique la ou un abonnement est annonce", () => {
    const d = divergencesDe({ recurring: null });
    expect(d).toHaveLength(1);
    expect(d[0].trouve).toContain("paiement unique");
  });

  it("refuse une periodicite annuelle", () => {
    const d = divergencesDe({ recurring: { interval: "year", interval_count: 1 } });
    expect(d).toHaveLength(1);
    expect(d[0].champ).toBe("recurring");
  });

  it("refuse une facturation tous les trois mois", () => {
    const d = divergencesDe({ recurring: { interval: "month", interval_count: 3 } });
    expect(d).toHaveLength(1);
    expect(d[0].trouve).toContain("interval_count=3");
  });

  it("refuse un tarif archive", () => {
    const d = divergencesDe({ active: false });
    expect(d).toHaveLength(1);
    expect(d[0].champ).toBe("active");
  });

  it("refuse un prix illisible sans supposer qu'il est bon", () => {
    for (const absent of [null, undefined]) {
      const v = verifierOffreStripe(absent);
      expect(v.coherent).toBe(false);
      if (!v.coherent) expect(v.divergences[0].champ).toBe("price");
    }
  });

  it("rend TOUTES les divergences, pas seulement la premiere", () => {
    const d = divergencesDe({ unit_amount: 100, currency: "usd", tax_behavior: "inclusive", active: false });
    expect(d.map((x) => x.champ).sort()).toEqual(["active", "currency", "tax_behavior", "unit_amount"]);
  });
});

describe("resumerDivergences — pour les journaux, jamais pour l'ecran", () => {
  it("nomme le champ, l'attendu, le trouve et la consequence", () => {
    const resume = resumerDivergences(divergencesDe({ tax_behavior: "inclusive" }));
    expect(resume).toContain("tax_behavior");
    expect(resume).toContain("attendu");
    expect(resume).toContain("trouvé");
  });

  it("reste vide quand il n'y a rien a dire", () => {
    expect(resumerDivergences([])).toBe("");
  });
});
