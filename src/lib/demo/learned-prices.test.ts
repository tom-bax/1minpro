import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyOverridesToCatalogue,
  clearTradeOverrides,
  countOverrides,
  loadOverrides,
  overridesForTrade,
  setOverride,
} from "./learned-prices";
import { buildDemoDevis } from "./generator";
import { getTrade } from "./trades";

const FIXED = new Date(2026, 5, 1, 12, 0, 0);

function installStorage(initial: string | null = null) {
  let stored = initial;
  const localStorage = {
    getItem: vi.fn(() => stored),
    setItem: vi.fn((_key: string, value: string) => {
      stored = value;
    }),
  };
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { localStorage },
  });
  return { localStorage, read: () => stored };
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, "window");
});

describe("price overrides storage", () => {
  it("returns an empty object during server rendering", () => {
    expect(loadOverrides()).toEqual({});
  });

  it("loads a valid object and rejects empty, primitive, or malformed storage", () => {
    installStorage('{"plombier":{"PL-WC":590}}');
    expect(loadOverrides()).toEqual({ plombier: { "PL-WC": 590 } });

    installStorage(null);
    expect(loadOverrides()).toEqual({});
    installStorage("null");
    expect(loadOverrides()).toEqual({});
    installStorage("42");
    expect(loadOverrides()).toEqual({});
    installStorage("not-json");
    expect(loadOverrides()).toEqual({});
  });

  it("rounds, clamps, exposes, counts, and clears overrides", () => {
    const storage = installStorage();

    expect(setOverride("plombier", "PL-WC", 590.126)).toEqual({
      plombier: { "PL-WC": 590.13 },
    });
    expect(setOverride("plombier", "PL-DIT", -10)).toEqual({
      plombier: { "PL-WC": 590.13, "PL-DIT": 0 },
    });
    expect(overridesForTrade("plombier")).toEqual({ "PL-WC": 590.13, "PL-DIT": 0 });
    expect(overridesForTrade("electricien")).toEqual({});
    expect(countOverrides("plombier")).toBe(2);
    expect(clearTradeOverrides("plombier")).toEqual({});
    expect(storage.localStorage.setItem).toHaveBeenCalled();
  });

  it("removes invalid prices and the empty trade bucket", () => {
    installStorage('{"plombier":{"PL-WC":590}}');
    expect(setOverride("plombier", "PL-WC", Number.NaN)).toEqual({});

    installStorage('{"plombier":{"PL-WC":590}}');
    expect(setOverride("plombier", "PL-WC", null)).toEqual({});
  });

  it("keeps working when private browsing rejects storage writes", () => {
    const { localStorage } = installStorage();
    localStorage.setItem.mockImplementation(() => {
      throw new Error("quota");
    });
    expect(setOverride("plombier", "PL-WC", 590)).toEqual({ plombier: { "PL-WC": 590 } });
  });
});

describe("applyOverridesToCatalogue", () => {
  it("remplace uniquement les prix surchargés", () => {
    const cat = applyOverridesToCatalogue("plombier", { "PL-WC": 590 });
    const wc = cat.find((i) => i.ref === "PL-WC");
    const douche = cat.find((i) => i.ref === "PL-DIT");
    const original = getTrade("plombier")!.catalogue.find((i) => i.ref === "PL-DIT")!;
    expect(wc?.prix_ht).toBe(590);
    expect(douche?.prix_ht).toBe(original.prix_ht); // inchangé
  });

  it("renvoie [] pour un métier inconnu", () => {
    expect(applyOverridesToCatalogue("inconnu", {})).toEqual([]);
  });
});

describe("buildDemoDevis avec priceOverrides", () => {
  it("utilise le prix personnalisé sur la ligne concernée", () => {
    const ref = buildDemoDevis("plombier", "rénovation salle de bain 6 m² WC suspendu", {
      now: FIXED,
    });
    const wcRef = ref.contenu.lignes.find((l) => /wc/i.test(l.description));
    expect(wcRef?.prix_unitaire_ht).toBe(650); // défaut catalogue

    const custom = buildDemoDevis("plombier", "rénovation salle de bain 6 m² WC suspendu", {
      now: FIXED,
      priceOverrides: { "PL-WC": 590 },
    });
    const wcCustom = custom.contenu.lignes.find((l) => /wc/i.test(l.description));
    expect(wcCustom?.prix_unitaire_ht).toBe(590);
    // Le total doit refléter la baisse de prix.
    expect(custom.contenu.total_ttc).toBeLessThan(ref.contenu.total_ttc);
  });

  it("reste déterministe avec overrides", () => {
    const a = buildDemoDevis("electricien", "mise aux normes tableau 70 m²", {
      now: FIXED,
      priceOverrides: { "EL-TAB": 1700 },
    });
    const b = buildDemoDevis("electricien", "mise aux normes tableau 70 m²", {
      now: FIXED,
      priceOverrides: { "EL-TAB": 1700 },
    });
    expect(a).toEqual(b);
    const tab = a.contenu.lignes.find((l) => /tableau/i.test(l.description));
    expect(tab?.prix_unitaire_ht).toBe(1700);
  });
});
