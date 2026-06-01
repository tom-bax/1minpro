import { describe, it, expect } from "vitest";
import {
  generateShareToken,
  computeShareExpiry,
  isShareValid,
  buildShareUrl,
  SHARE_DEFAULT_VALIDITE_JOURS,
} from "./share";

describe("generateShareToken", () => {
  it("produit un token URL-safe d'au moins 43 caractères (32 octets base64url)", () => {
    const t = generateShareToken();
    expect(t.length).toBeGreaterThanOrEqual(43);
    expect(t).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("génère des tokens uniques", () => {
    const tokens = new Set(Array.from({ length: 200 }, () => generateShareToken()));
    expect(tokens.size).toBe(200);
  });

  it("respecte une taille personnalisée", () => {
    expect(generateShareToken(16).length).toBeGreaterThanOrEqual(22);
  });
});

describe("computeShareExpiry", () => {
  it("ajoute le bon nombre de jours", () => {
    const from = new Date("2026-01-01T00:00:00.000Z");
    const exp = computeShareExpiry(30, from);
    expect(exp.toISOString().slice(0, 10)).toBe("2026-01-31");
  });

  it("retombe sur la valeur par défaut si jours invalide", () => {
    const from = new Date("2026-01-01T00:00:00.000Z");
    const exp = computeShareExpiry(0, from);
    const expected = new Date(from);
    expected.setDate(expected.getDate() + SHARE_DEFAULT_VALIDITE_JOURS);
    expect(exp.toISOString().slice(0, 10)).toBe(expected.toISOString().slice(0, 10));
  });
});

describe("isShareValid", () => {
  const now = new Date("2026-06-01T12:00:00.000Z");

  it("valide une date future", () => {
    expect(isShareValid("2026-06-02T12:00:00.000Z", now)).toBe(true);
  });
  it("invalide une date passée", () => {
    expect(isShareValid("2026-05-31T12:00:00.000Z", now)).toBe(false);
  });
  it("considère null comme valide (jamais d'expiration)", () => {
    expect(isShareValid(null, now)).toBe(true);
  });
  it("invalide une date illisible", () => {
    expect(isShareValid("pas-une-date", now)).toBe(false);
  });
});

describe("buildShareUrl", () => {
  it("assemble origine + token", () => {
    expect(buildShareUrl("https://1minpro.com", "abc")).toBe("https://1minpro.com/devis/abc");
  });
  it("supprime les slashs finaux superflus", () => {
    expect(buildShareUrl("https://1minpro.com///", "abc")).toBe("https://1minpro.com/devis/abc");
  });
});
