#!/usr/bin/env node
/**
 * Vérifie la suite de tests — et vérifie qu'elle a bien TOURNÉ.
 *
 * POURQUOI PAS `npx vitest run` DIRECTEMENT. Une suite qui n'exécute rien sort
 * en 0 et affiche du vert. C'est la panne la plus discrète d'une vérification :
 * un motif d'inclusion cassé, un fichier renommé, et la garantie disparaît sans
 * que rien ne change à l'écran.
 *
 * Ce script compte donc les fichiers de test SUR LE DISQUE et exige que vitest
 * en ait exécuté autant. Le nombre n'est écrit nulle part : il est mesuré des
 * deux côtés, puis comparé.
 */
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");

function fichiersDeTest(dir, acc = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name.startsWith(".")) continue;
    const chemin = join(dir, e.name);
    if (e.isDirectory()) fichiersDeTest(chemin, acc);
    else if (/\.test\.(ts|tsx|mjs)$/.test(e.name)) acc.push(chemin);
  }
  return acc;
}

const surDisque = [...fichiersDeTest(join(RACINE, "src")), ...fichiersDeTest(join(RACINE, "scripts"))].length;

const r = spawnSync("npx", ["vitest", "run"], {
  cwd: RACINE, encoding: "utf8", shell: true, maxBuffer: 32 * 1024 * 1024,
});
const sortie = (r.stdout || "") + (r.stderr || "");

if (r.status !== 0) {
  console.error(sortie.slice(-4000));
  console.error(`\n✗ la suite sort en ${r.status}`);
  process.exit(1);
}

const mFichiers = sortie.match(/Test Files\s+(\d+) passed \((\d+)\)/);
const mTests = sortie.match(/Tests\s+(\d+) passed \((\d+)\)/);

if (!mFichiers || !mTests) {
  console.error(sortie.slice(-4000));
  console.error("\n✗ bilan de la suite illisible : on ne conclut pas sur une sortie qu'on ne comprend pas");
  process.exit(1);
}

const executes = Number(mFichiers[1]);
const tests = Number(mTests[1]);

console.log(`  fichiers de test sur le disque : ${surDisque}`);
console.log(`  fichiers de test executes      : ${executes}`);
console.log(`  assertions passees             : ${tests}`);

if (executes !== surDisque) {
  console.error(`\n✗ ${surDisque - executes} fichier(s) de test n'ont PAS ete executes — une suite qui saute des fichiers rend un vert qui ne prouve rien`);
  process.exit(1);
}
if (tests < 1) {
  console.error("\n✗ aucune assertion executee");
  process.exit(1);
}

console.log("suite verification passed");
