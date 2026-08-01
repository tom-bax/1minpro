import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * Garde structurelle sur l'authentification des pages.
 *
 * Ce test ne vérifie pas une fonction : il vérifie qu'une ERREUR DE PRODUCTION
 * ne peut pas revenir. Les pages du groupe `(app)` s'écrivaient `user!.id` en se
 * fiant au layout — or React rend layout et page EN PARALLÈLE, le `redirect()`
 * du layout n'empêche donc rien. Sur une session expirée, `user` valait `null`
 * et l'artisan recevait une page d'erreur au lieu de l'écran de connexion.
 *
 * Aucun test unitaire n'aurait attrapé ça : le code compilait, et l'assertion
 * `!` servait précisément à faire taire le compilateur. Seule une règle sur la
 * forme du code protège durablement.
 */

const RACINE_APP = join(process.cwd(), "src", "app", "(app)");

function fichiersTsx(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const chemin = join(dir, e.name);
    if (e.isDirectory()) return fichiersTsx(chemin);
    return e.name.endsWith(".tsx") || e.name.endsWith(".ts") ? [chemin] : [];
  });
}

const FICHIERS = fichiersTsx(RACINE_APP);

describe("authentification des pages du groupe (app)", () => {
  it("trouve bien les fichiers à contrôler", () => {
    // Si l'arborescence bouge, ce test doit échouer plutôt que passer à vide.
    expect(FICHIERS.length).toBeGreaterThan(5);
  });

  it("n'affirme jamais qu'un utilisateur existe avec `user!`", () => {
    const fautifs = FICHIERS.filter((f) => /\buser!/.test(readFileSync(f, "utf8")));
    expect(fautifs.map((f) => f.replace(process.cwd(), ""))).toEqual([]);
  });

  it("ne relit pas la session à la main dans une page — `requireUser` s'en charge", () => {
    // Les Server Actions (`_actions/`) et les routes ont un autre contrat : elles
    // renvoient une erreur au client plutôt que de rediriger.
    const pages = FICHIERS.filter(
      (f) => /(page|layout)\.tsx$/.test(f) && !f.includes("_actions")
    );
    const fautifs = pages.filter((f) => {
      const src = readFileSync(f, "utf8");
      // Le layout du groupe garde le contrôle brut : c'est la garde générale,
      // et il n'exploite aucun champ de l'utilisateur.
      if (f.endsWith(join("(app)", "layout.tsx"))) return false;
      return src.includes("auth.getUser()");
    });
    expect(fautifs.map((f) => f.replace(process.cwd(), ""))).toEqual([]);
  });
});
