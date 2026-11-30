#!/usr/bin/env node
/**
 * Types + lint, avec un marqueur de succès explicite.
 *
 * `tsc --noEmit` ne dit RIEN quand tout va bien, et `npx` intercale ses propres
 * lignes de service. Une vérification ne peut pas s'appuyer sur « la sortie est
 * vide » : elle ne le sera jamais tout à fait. On exige donc, pour chaque
 * outil, une sortie 0 ET l'absence de tout diagnostic reconnaissable.
 */
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");

const outils = [
  { nom: "types", cmd: "npx", args: ["tsc", "--noEmit"], diagnostic: /error TS\d+/ },
  // ESLint directement, et non `next lint` : ce dernier est déprécié (retiré dans
  // Next 16) et ne relit que quelques répertoires. Il annonçait donc « 0 erreur »
  // pendant que `npm run lint` — la commande de la CI et de la doc — sortait en 1.
  // Une porte qui ne mesure pas ce que mesure la CI ne garantit rien.
  { nom: "lint", cmd: "npx", args: ["eslint"], diagnostic: /\d+\s+error|✖\s+\d+\s+problem/ },
];

let echecs = 0;
for (const o of outils) {
  const r = spawnSync(o.cmd, o.args, { cwd: RACINE, encoding: "utf8", shell: true, maxBuffer: 32 * 1024 * 1024 });
  const sortie = (r.stdout || "") + (r.stderr || "");
  const diag = o.diagnostic.test(sortie);
  if (r.status !== 0 || diag) {
    console.error(`✗ ${o.nom} : sortie=${r.status}${diag ? ", diagnostics presents" : ""}`);
    console.error(sortie.slice(-3000));
    echecs++;
  } else {
    console.log(`  ✓ ${o.nom}`);
  }
}

if (echecs > 0) process.exit(1);
console.log("statique verification passed");
