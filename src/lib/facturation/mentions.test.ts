import { describe, it, expect } from "vitest";
import { buildMentionsLegales } from "./mentions";

describe("buildMentionsLegales", () => {
  it("inclut SIRET, pénalités et délai de paiement par défaut", () => {
    const m = buildMentionsLegales({ siret: "12345678900011" });
    expect(m.some((x) => x.includes("SIRET : 12345678900011"))).toBe(true);
    expect(m.some((x) => x.includes("pénalités"))).toBe(true);
    expect(m.some((x) => x.includes("30 jours"))).toBe(true);
  });

  it("affiche la franchise en base (293 B) plutôt que la TVA intracom", () => {
    const m = buildMentionsLegales({ franchiseTva: true, tvaIntracom: "FR123" });
    expect(m.some((x) => x.includes("293 B"))).toBe(true);
    expect(m.some((x) => x.includes("FR123"))).toBe(false);
  });

  it("affiche la TVA intracom hors franchise", () => {
    const m = buildMentionsLegales({ tvaIntracom: "FR40123456789" });
    expect(m.some((x) => x.includes("FR40123456789"))).toBe(true);
  });

  it("ajoute décennale et médiateur quand fournis", () => {
    const m = buildMentionsLegales({
      assuranceDecennale: "AXA n°123",
      mediateurNom: "CM2C",
      mediateurUrl: "https://cm2c.net",
      delaiPaiementJours: 45,
    });
    expect(m.some((x) => x.includes("décennale"))).toBe(true);
    expect(m.some((x) => x.includes("CM2C"))).toBe(true);
    expect(m.some((x) => x.includes("45 jours"))).toBe(true);
  });
});
