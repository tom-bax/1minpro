import { describe, it, expect } from "vitest";
import {
  SITE_URL,
  SITE_NAME,
  SOCIAL_CARD,
  DEFAULT_TITLE,
  DEFAULT_DESCRIPTION,
} from "./seo";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";

describe("constantes de partage social", () => {
  it("expose une URL de site absolue et valide", () => {
    expect(() => new URL(SITE_URL)).not.toThrow();
    expect(SITE_URL).not.toMatch(/\/$/); // pas de slash final (concaténations)
  });

  it("la carte sociale respecte le ratio 1200×630 attendu par OG/Twitter", () => {
    expect(SOCIAL_CARD.width).toBe(1200);
    expect(SOCIAL_CARD.height).toBe(630);
    expect(SOCIAL_CARD.url).toMatch(/^\//); // relative → résolue via metadataBase
    expect(SOCIAL_CARD.alt.length).toBeGreaterThan(10);
  });

  it("titre et description sont exploitables par un moteur/aperçu", () => {
    expect(SITE_NAME).toBe("1minpro");
    expect(DEFAULT_TITLE).toContain("1minpro");
    expect(DEFAULT_TITLE.length).toBeLessThanOrEqual(70); // évite la troncature SERP
    expect(DEFAULT_DESCRIPTION.length).toBeGreaterThan(50);
    expect(DEFAULT_DESCRIPTION.length).toBeLessThanOrEqual(200);
  });
});

describe("sitemap", () => {
  const entries = sitemap();
  const urls = entries.map((e) => String(e.url));

  it("référence la page d'accueil en priorité maximale", () => {
    const home = entries.find((e) => String(e.url) === SITE_URL);
    expect(home?.priority).toBe(1);
  });

  it("référence les pages d'entrée du funnel (démo + inscription)", () => {
    // /demo est la porte d'entrée « sans inscription » : son absence coûtait
    // de l'acquisition organique.
    expect(urls).toContain(`${SITE_URL}/demo`);
    expect(urls).toContain(`${SITE_URL}/signup`);
  });

  it("référence les pages légales obligatoires", () => {
    for (const p of ["/mentions-legales", "/cgu", "/confidentialite"]) {
      expect(urls).toContain(`${SITE_URL}${p}`);
    }
  });

  it("n'expose aucune URL privée (app authentifiée ou API)", () => {
    for (const u of urls) {
      expect(u).not.toContain("/app/");
      expect(u).not.toContain("/api/");
    }
  });

  it("ne contient pas de doublon", () => {
    expect(new Set(urls).size).toBe(urls.length);
  });

  it("toutes les URL sont absolues", () => {
    for (const u of urls) expect(() => new URL(u)).not.toThrow();
  });
});

describe("robots", () => {
  const r = robots();

  it("interdit l'indexation de l'app authentifiée et des API", () => {
    const rules = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    const disallow = ([] as string[]).concat(rules?.disallow ?? []);
    expect(disallow).toContain("/app/");
    expect(disallow).toContain("/api/");
  });

  it("déclare le sitemap", () => {
    expect(r.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
  });
});
