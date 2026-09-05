import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Toute action serveur est-elle ATTEIGNABLE depuis l'interface ?
 *
 * POURQUOI. `creerAvoir` était écrit, testé, complet — et **aucune interface ne
 * l'appelait**. Une facture émise ne se supprime pas : l'unique correction
 * admise par la loi est un avoir. L'artisan qui s'était trompé de montant
 * n'avait donc, dans le produit, aucune issue. Rien ne le signalait : le code
 * compile, les tests de l'action passent, la couverture est bonne. Il a fallu
 * chercher les appelants un par un pour s'en apercevoir (corrigé en #132).
 *
 * Une action serveur sans appelant n'est pas du code inutile : c'est une
 * **fonctionnalité que l'artisan ne peut pas atteindre**. La distinction
 * compte, parce que la seconde se paie en usage et pas en octets.
 *
 * CE QUE CE TEST NE PRÉTEND PAS FAIRE. Il compte les mentions du nom ailleurs
 * dans `src/`, pas les appels réels — un nom mentionné dans un commentaire
 * suffirait à le satisfaire. C'est volontaire : le but est d'attraper le zéro
 * absolu, celui qui reste invisible pendant des mois, pas d'auditer les
 * chemins d'appel. Un contrôle grossier qui trouve vaut mieux qu'un contrôle
 * fin qu'on n'écrit pas.
 */

const RACINE = process.cwd();

/**
 * Actions dont l'absence d'appelant est DÉLIBÉRÉE.
 *
 * Vide, et c'est voulu : y inscrire un nom oblige à écrire pourquoi, plutôt
 * qu'à laisser une fonctionnalité inatteignable se fondre dans le décor.
 */
const TOLEREES: Record<string, string> = {};

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const chemin = join(dir, e.name);
    if (e.isDirectory()) return sources(chemin);
    if (!/\.tsx?$/.test(e.name)) return [];
    return [chemin];
  });
}

const FICHIERS = sources(join(RACINE, "src")).map((chemin) => ({
  chemin,
  src: readFileSync(chemin, "utf8"),
}));

/** Exports d'un fichier marqué `"use server"` — donc appelables depuis le client. */
function actionsServeur(): Array<{ chemin: string; nom: string }> {
  const trouvees: Array<{ chemin: string; nom: string }> = [];
  for (const { chemin, src } of FICHIERS) {
    if (!/^\s*["']use server["']/m.test(src)) continue;
    for (const m of src.matchAll(/export\s+async\s+function\s+(\w+)/g)) {
      trouvees.push({ chemin, nom: m[1] });
    }
  }
  return trouvees;
}

/** Nombre de mentions du nom AILLEURS que dans son propre fichier. */
function mentionsAilleurs(nom: string, sauf: string): number {
  const re = new RegExp(`\\b${nom}\\b`, "g");
  let n = 0;
  for (const { chemin, src } of FICHIERS) {
    if (chemin === sauf) continue;
    n += [...src.matchAll(re)].length;
  }
  return n;
}

const ACTIONS = actionsServeur();

describe("actions serveur atteignables", () => {
  it("trouve encore les actions serveur du produit", () => {
    // Sans ce garde, une extraction cassée rendrait le test vert pour toujours
    // en ne mesurant plus rien — et le défaut qu'il empêche est justement
    // celui qui ne se voit pas.
    expect(ACTIONS.length, "aucune action serveur extraite").toBeGreaterThan(10);
  });

  it("n'en laisse aucune sans appelant", () => {
    const orphelines = ACTIONS.filter(
      ({ chemin, nom }) => !TOLEREES[nom] && mentionsAilleurs(nom, chemin) === 0
    ).map(({ chemin, nom }) => `${chemin.replace(RACINE, "")} → ${nom}()`);

    expect(orphelines).toEqual([]);
  });
});
