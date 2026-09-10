import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Sentry attend-il le chargement de la page avant de se télécharger ?
 *
 * POURQUOI CE GARDE-FOU EXISTE — et il vient d'une erreur, la mienne.
 *
 * Le SDK pèse 133 ko. Mesuré sur la production en 4G médiocre, il coûtait
 * **+2,48 s** à la landing : chargé en `import()` — donc « non bloquant » — mais
 * la requête partait AU MONTAGE et volait de la bande passante à ce qui doit
 * s'afficher.
 *
 * Premier correctif : `requestIdleCallback` seul. **Il ne corrigeait rien.**
 * Cette fonction mesure l'inactivité du PROCESSEUR, pas du réseau — et sur une
 * connexion lente, le processeur est justement oisif pendant qu'on attend les
 * octets. Elle se déclenchait à 332 ms, quand le réseau ne se calmait qu'à
 * 1412 ms. Seule la mesure l'a montré ; à la lecture, le code paraissait juste.
 *
 * Le correctif qui marche attend `load`, PUIS un repos processeur. Vérifié :
 * l'écart sur le jalon `load` tombe de +2,48 s à **+0,00 s**.
 *
 * Ce test empêche de « simplifier » vers la version qui ne marche pas — elle
 * est plus courte, plus élégante, et fausse.
 *
 * Vérifier à la main :
 *   node scripts/mesurer-chemin-critique.mjs --base <url> --bloquer sentry
 */

const SOURCE = readFileSync(join(process.cwd(), "src", "instrumentation-client.ts"), "utf8");

/** Le code seul : un commentaire qui CITE un piège ne doit pas compter comme le piège. */
const CODE = SOURCE.split("\n")
  .filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l))
  .join("\n");

describe("Sentry ne concurrence pas le chemin critique", () => {
  it("attend l'événement `load` avant de demander le SDK", () => {
    expect(CODE).toMatch(/addEventListener\(\s*["']load["']/);
  });

  it("gère le cas où `load` est DÉJÀ passé", () => {
    // Sans ce garde, l'écouteur n'est jamais appelé sur une page déjà chargée —
    // et Sentry ne se charge alors JAMAIS. Une panne silencieuse d'observabilité
    // est pire qu'un SDK trop tôt : plus personne ne voit les erreurs.
    expect(CODE).toContain("readyState");
  });

  it("n'appelle pas `import(\"@sentry/nextjs\")` au montage", () => {
    // L'import doit être DANS le rappel différé, pas au niveau du module.
    const lignes = CODE.split("\n");
    const iImport = lignes.findIndex((l) => l.includes('import("@sentry/nextjs")'));
    expect(iImport, "import du SDK introuvable").toBeGreaterThan(-1);
    const avant = lignes.slice(0, iImport).join("\n");
    expect(avant, "l'import doit être différé").toMatch(/apresLeChargement\(/);
  });

  it("garde un repli pour les navigateurs sans requestIdleCallback", () => {
    // Safari < 16.4. Sans repli, Sentry ne se chargerait jamais chez eux.
    expect(CODE).toContain("setTimeout");
  });

  it("borne l'attente — un onglet jamais au repos ne doit pas tout suspendre", () => {
    expect(CODE).toMatch(/timeout:\s*\d/);
  });
});
