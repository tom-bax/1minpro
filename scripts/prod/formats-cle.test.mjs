import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Le contrôle d'étanchéité sait-il encore trouver la clé publique ?
 *
 * POURQUOI CE TEST. `verifier-prod.mjs` extrait la clé publique du bundle SERVI
 * pour sonder les tables sensibles — c'est ainsi qu'il vérifie qu'aucune n'est
 * lisible par un inconnu. Il ne cherchait qu'un JWT (`eyJ…`).
 *
 * Or Supabase a migré : la nouvelle clé « publishable » n'est pas un JWT
 * (`sb_publishable_…`). Constaté le 2026-09-06, la production servait déjà une
 * clé de ce format. La clé restait donc introuvable et **le contrôle de fuite
 * ne s'exécutait plus** — depuis des semaines, sans qu'on le sache.
 *
 * Il le DISAIT (« fuite non vérifiable »), et c'est ce qui a permis de s'en
 * apercevoir : un contrôle honnête sur ce qu'il n'a pas mesuré vaut mieux qu'un
 * vert imméritié. Mais un contrôle de sécurité qui ne s'exécute pas ne protège
 * personne.
 *
 * On teste les FORMATS eux-mêmes, pas le réseau : le test doit passer sans
 * production accessible.
 */

const SOURCE = readFileSync(join(process.cwd(), "scripts", "verifier-prod.mjs"), "utf8");

/** Récupère le tableau de formats déclaré dans le script, tel quel. */
function formats() {
  const bloc = SOURCE.match(/const FORMATS_CLE_PUBLIQUE = \[([\s\S]*?)\];/);
  if (!bloc) throw new Error("FORMATS_CLE_PUBLIQUE introuvable dans verifier-prod.mjs");
  return bloc[1]
    .split("\n")
    .map((l) => l.trim().replace(/,$/, "").replace(/\s*\/\/.*$/, ""))
    .filter((l) => l.startsWith("/"))
    .map((l) => {
      const fin = l.lastIndexOf("/");
      return new RegExp(l.slice(1, fin));
    });
}

const FORMATS = formats();
const trouve = (valeur) => FORMATS.some((f) => f.test(valeur));

describe("formats de clé publique reconnus par verifier-prod", () => {
  it("en déclare au moins deux — l'ancien ET le nouveau", () => {
    expect(FORMATS.length).toBeGreaterThanOrEqual(2);
  });

  it("reconnaît le nouveau format, celui que sert la production", () => {
    expect(trouve("sb_publishable_kUGojMaExampleExample123456")).toBe(true);
  });

  it("reconnaît encore le JWT historique", () => {
    const jwt = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIn0.CRXP1A7WOeoJeXxjNni43k";
    expect(trouve(jwt)).toBe(true);
  });

  it("ne se déclenche pas sur du JavaScript ordinaire du bundle", () => {
    // Un format trop permissif attraperait n'importe quel identifiant minifié
    // et sonderait la base avec une valeur qui n'est pas une clé — le verdict
    // « aucune fuite » serait alors sans valeur.
    for (const bruit of [
      "function e(t){return t.publishable}",
      "const sb_publishable=1",
      "eyJ",
      "https://exemple.supabase.co",
    ]) {
      expect(trouve(bruit), bruit).toBe(false);
    }
  });
});
