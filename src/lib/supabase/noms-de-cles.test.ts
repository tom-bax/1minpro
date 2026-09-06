import { describe, it, expect, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { clePublique, cleDeService, urlProjet } from "./noms-de-cles";

/**
 * Les deux conventions de nommage Supabase sont-elles vraiment acceptées ?
 *
 * L'enjeu est concret : sans ce repli, l'intégration officielle Vercel ↔
 * Supabase ne sert à rien pour ce produit, et les deux clés doivent être
 * recopiées à la main dans Vercel. Une clé recopiée est une clé qu'on peut
 * coller de travers — c'est déjà arrivé ici, et ça avait cassé la connexion.
 */

const CLES = [
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_SECRET_KEY",
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_URL",
] as const;

const initial = Object.fromEntries(CLES.map((k) => [k, process.env[k]]));

afterEach(() => {
  for (const k of CLES) {
    if (initial[k] === undefined) delete process.env[k];
    else process.env[k] = initial[k];
  }
});

function poser(valeurs: Partial<Record<(typeof CLES)[number], string>>) {
  for (const k of CLES) delete process.env[k];
  for (const [k, v] of Object.entries(valeurs)) process.env[k] = v;
}

describe("clePublique", () => {
  it("prend le nom historique quand il est là", () => {
    poser({ NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon" });
    expect(clePublique()).toBe("anon");
  });

  it("se rabat sur le nom posé par l'intégration Vercel", () => {
    poser({ NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "publishable" });
    expect(clePublique()).toBe("publishable");
  });

  it("préfère le nom historique si les deux existent", () => {
    // Un projet Supabase récent expose les deux. Changer de clé au gré de
    // l'ordre de lecture rendrait le comportement imprévisible d'un
    // déploiement à l'autre.
    poser({
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "publishable",
    });
    expect(clePublique()).toBe("anon");
  });

  it("traite une chaîne vide comme une absence", () => {
    // Vercel garde parfois une variable déclarée mais vide. Sans ça, le repli
    // ne se déclencherait pas et la connexion échouerait sans raison visible.
    poser({ NEXT_PUBLIC_SUPABASE_ANON_KEY: "", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "pub" });
    expect(clePublique()).toBe("pub");
  });

  it("rend undefined quand aucun des deux noms n'est posé", () => {
    poser({});
    expect(clePublique()).toBeUndefined();
  });
});

describe("cleDeService", () => {
  it("accepte les deux noms, et préfère l'historique", () => {
    poser({ SUPABASE_SERVICE_ROLE_KEY: "role" });
    expect(cleDeService()).toBe("role");
    poser({ SUPABASE_SECRET_KEY: "secret" });
    expect(cleDeService()).toBe("secret");
    poser({ SUPABASE_SERVICE_ROLE_KEY: "role", SUPABASE_SECRET_KEY: "secret" });
    expect(cleDeService()).toBe("role");
  });
});

describe("urlProjet", () => {
  it("accepte les deux noms, et préfère le public", () => {
    poser({ SUPABASE_URL: "https://b.supabase.co" });
    expect(urlProjet()).toBe("https://b.supabase.co");
    poser({ NEXT_PUBLIC_SUPABASE_URL: "https://a.supabase.co", SUPABASE_URL: "https://b.supabase.co" });
    expect(urlProjet()).toBe("https://a.supabase.co");
  });
});

describe("compatibilité avec l'inlining Next.js", () => {
  it("écrit chaque variable NEXT_PUBLIC_ littéralement", () => {
    // LE piège. Next.js remplace chaque occurrence TEXTUELLE de
    // `process.env.NEXT_PUBLIC_…` par sa valeur au build. Un accès calculé
    // (`process.env[nom]`) ne serait pas remplacé : la valeur vaudrait
    // `undefined` dans le navigateur — connexion morte — tout en marchant
    // parfaitement côté serveur, où `process.env` existe vraiment. Le défaut
    // ne se verrait donc qu'en production, dans le navigateur d'un artisan.
    const source = readFileSync(join(process.cwd(), "src/lib/supabase/noms-de-cles.ts"), "utf8");
    expect(source).toContain("process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY");
    expect(source).toContain("process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
    expect(source).toContain("process.env.NEXT_PUBLIC_SUPABASE_URL");

    // Aucun accès par index sur `process.env` — mais on juge le CODE, pas les
    // commentaires : le module explique justement ce piège en le citant. Une
    // première version de ce test échouait sur sa propre documentation, ce qui
    // pousse à effacer l'explication plutôt qu'à respecter la règle.
    const codeSeul = source
      .split("\n")
      .filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l))
      .join("\n");
    expect(codeSeul).not.toMatch(/process\.env\[/);
  });
});
