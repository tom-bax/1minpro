#!/usr/bin/env node
/**
 * Vérification RLS du dépôt — lit le SQL, rend un verdict, sort en 1 au défaut.
 *
 *   node scripts/verify-rls.mjs            verdict + défauts
 *   node scripts/verify-rls.mjs --tableau  recensement table par table
 *
 * Ne touche à aucune base : l'oracle est le SQL versionné. Ce que la base de
 * PRODUCTION applique réellement est une autre question — elle se vérifie par
 * la requête donnée dans docs/SECURITE-RLS.md, car une migration présente dans
 * le dépôt n'est pas une migration appliquée.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { auditerSql } from "./lib/rls-audit.mjs";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
const DOSSIER = join(RACINE, "supabase");

const gras = (s) => `\u001b[1m${s}\u001b[0m`;
const rouge = (s) => `\u001b[31m${s}\u001b[0m`;
const vert = (s) => `\u001b[32m${s}\u001b[0m`;
const jaune = (s) => `\u001b[33m${s}\u001b[0m`;

/**
 * Les migrations par numéro croissant — 000 (schéma initial) en tête.
 *
 * L'ordre est ce qui rend l'audit juste : une policy créée en 000 puis
 * supprimée en 008 ne doit pas compter comme présente.
 */
function fichiersOrdonnes() {
  return readdirSync(join(DOSSIER, "migrations"))
    .filter((f) => f.endsWith(".sql"))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
    .map((f) => ({ nom: `migrations/${f}`, sql: readFileSync(join(DOSSIER, "migrations", f), "utf8") }));
}

const fichiers = fichiersOrdonnes();
const r = auditerSql(fichiers);
const tableau = process.argv.includes("--tableau");

console.log(gras("\nAudit RLS — etat final apres application ordonnee du SQL"));
console.log(`  ${fichiers.length} fichiers : ${fichiers.map((f) => f.nom.replace("migrations/", "")).join(", ")}\n`);

if (tableau) {
  for (const t of r.tables) {
    const policies = [...t.policies.values()];
    const etat = t.rls ? vert("RLS active ") : rouge("RLS ABSENTE");
    const detail = policies.length
      ? policies.map((p) => `${p.nom} [${p.commande}]`).join(", ")
      : jaune("aucune policy (acces refuse par defaut)");
    console.log(`  ${etat}  ${t.nom.padEnd(24)} ${detail}`);
  }
  console.log();
}

for (const o of r.ouverturesAssumees) {
  console.log(jaune(`  ● ouverture assumee : ${o.table}."${o.nom}" — ${o.raison}`));
}

if (r.defauts.length > 0) {
  console.log(rouge(gras(`\n✗ ${r.defauts.length} defaut(s) RLS\n`)));
  for (const d of r.defauts) {
    const ou = d.policy ? `${d.table}."${d.policy}" (${d.fichier})` : d.table;
    console.log(rouge(`  ✗ ${ou}`));
    console.log(`      ${d.motif}`);
  }
  console.log();
  process.exit(1);
}

if (tableau) console.log(gras(`${r.protegees}/${r.total} tables protegees`));
console.log(vert(gras("verification RLS reussie")));
