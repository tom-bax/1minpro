import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * Garde structurelle sur les routes PDF.
 *
 * Ces routes sont atteintes par un LIEN du navigateur, jamais par `fetch`. Un
 * `Response.json({ error })` n'y est donc pas une erreur d'API : c'est ce que
 * l'artisan voit s'afficher — ou trouve enregistré dans ses téléchargements.
 * `{"error":"Non authentifié"}` sur le chemin « envoyer un devis ».
 *
 * `pdfBlockedResponse` existait déjà pour ça, mais rien n'obligeait à s'en
 * servir : la moitié des sorties d'échec y échappaient encore.
 */

const RACINE_API = join(process.cwd(), "src", "app", "api");

function routesPdf(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const chemin = join(dir, e.name);
    if (e.isDirectory()) return routesPdf(chemin);
    return e.name === "route.ts" && chemin.includes("pdf") ? [chemin] : [];
  });
}

const ROUTES = routesPdf(RACINE_API);

/**
 * Code seul, commentaires retirés.
 *
 * Sans ça, la ligne qui EXPLIQUE pourquoi `.single()` est proscrit compte comme
 * une infraction. Un garde-fou qui punit sa propre justification pousse à
 * effacer l'explication plutôt qu'à respecter la règle.
 */
function codeSeul(fichier: string): string {
  return readFileSync(fichier, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trimStart().startsWith("//") && !l.trimStart().startsWith("*"))
    .join("\n");
}

describe("routes PDF", () => {
  it("trouve bien les routes à contrôler", () => {
    // Trois aujourd'hui : devis privé, facture, devis partagé.
    expect(ROUTES.length).toBeGreaterThanOrEqual(3);
  });

  it("ne rendent jamais un JSON d'erreur au navigateur", () => {
    const fautives = ROUTES.filter((f) => {
      return /(?:Next)?Response\.json\(\s*\{\s*error/.test(codeSeul(f));
    });
    expect(fautives.map((f) => f.replace(process.cwd(), ""))).toEqual([]);
  });

  it("passent toutes par la page d'échec brandée", () => {
    const sans = ROUTES.filter((f) => !codeSeul(f).includes("pdfBlockedResponse"));
    expect(sans.map((f) => f.replace(process.cwd(), ""))).toEqual([]);
  });

  it("ne présument jamais d'une lecture réussie avec `.single()`", () => {
    // `.single()` rend une erreur quand il n'y a AUCUNE ligne : « client
    // supprimé » et « base injoignable » deviennent indiscernables, et le PDF
    // partait adressé à « Client », sans adresse — un document légal.
    const fautives = ROUTES.filter((f) => /\.single\(\)/.test(codeSeul(f)));
    expect(fautives.map((f) => f.replace(process.cwd(), ""))).toEqual([]);
  });
});
