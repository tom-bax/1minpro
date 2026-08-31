#!/usr/bin/env node
/**
 * Étanchéité de la base de PRODUCTION, mesurée comme un tiers le ferait.
 *
 *   node scripts/verify-rls-prod.mjs
 *
 * POURQUOI CE SCRIPT EXISTE, EN PLUS DE `verify:rls`.
 *
 * `verify:rls` prouve que le SQL **versionné** est sain. Il ne prouve
 * strictement rien sur ce que la base **exécute**. Dans ce dépôt, les
 * migrations sont appliquées à la main : les 004, 005 et 006 ont attendu des
 * semaines entre leur écriture et leur application. Un correctif de sécurité
 * qui n'existe que dans le dépôt ne protège personne.
 *
 * Ce script ne demande AUCUN secret. Il n'utilise que l'URL du projet et la
 * clé `anon` — deux valeurs publiques par conception, déjà présentes dans le
 * bundle envoyé à chaque visiteur. C'est précisément ce qu'un tiers possède,
 * et donc exactement le point de vue depuis lequel il faut mesurer.
 *
 * Il échoue bruyamment plutôt que de conclure à tort : environnement absent,
 * hôte injoignable, ou pointé sur un socle local — dans les trois cas, un
 * « rien ne sort » ne prouverait rien.
 */
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ESC = String.fromCharCode(27);
const couleur = (c) => (s) => `${ESC}[${c}m${s}${ESC}[0m`;
const vert = couleur(32);
const rouge = couleur(31);
const jaune = couleur(33);
const gras = couleur(1);

/** Tables qui portent des données d'artisan ou de son client final. */
const TABLES_SENSIBLES = [
  "devis", "profiles", "clients", "factures", "devis_versions",
  "prestations_catalogue", "materiaux", "prix_observations", "agent_runs",
];

function lireEnv() {
  const chemin = join(RACINE, ".env.local");
  if (!existsSync(chemin)) return {};
  return Object.fromEntries(
    readFileSync(chemin, "utf8")
      .split(/\r?\n/)
      .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
      .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")])
  );
}

function abandonner(raison, remede) {
  console.log(rouge(gras(`\nKO ${raison}`)));
  if (remede) console.log(jaune(remede));
  console.log(
    jaune(
      "\n  Sans mesure, on ne conclut pas. Un « rien ne sort » obtenu d'une adresse\n" +
      "  injoignable ressemble trait pour trait a une base parfaitement etanche."
    )
  );
  process.exit(1);
}

const env = { ...lireEnv(), ...process.env };
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const anon = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

console.log(gras("\nEtancheite de la base de PRODUCTION — point de vue d'un tiers\n"));

if (!url || !anon) {
  abandonner(
    "NEXT_PUBLIC_SUPABASE_URL ou NEXT_PUBLIC_SUPABASE_ANON_KEY absente",
    "  Dashboard Supabase -> Project Settings -> API, puis dans .env.local :\n" +
    "    NEXT_PUBLIC_SUPABASE_URL=https://<projet>.supabase.co\n" +
    "    NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...\n" +
    "  Ces deux valeurs sont publiques : elles partent deja dans le bundle navigateur."
  );
}

let hote;
try {
  hote = new URL(url).host;
} catch {
  abandonner(`URL illisible : ${url}`);
}

// Un socle local ne prouve rien sur la production : il est etanche par
// construction depuis que la 008 y est appliquee.
if (/^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(hote)) {
  abandonner(
    `l'environnement pointe vers un socle LOCAL (${hote}), pas vers la production`,
    "  Pour le socle local, la verification equivalente est :\n" +
    "    node scripts/db-local.mjs --sonder-anon"
  );
}

console.log(`  projet    : ${hote}`);
console.log(`  role      : anon (cle publique, celle du bundle navigateur)`);
console.log(`  tables    : ${TABLES_SENSIBLES.length}\n`);

let joignable = false;
let fuites = 0;
const details = [];

for (const table of TABLES_SENSIBLES) {
  let r;
  try {
    r = await fetch(`${url}/rest/v1/${table}?select=id&limit=1`, {
      headers: { apikey: anon, Authorization: `Bearer ${anon}` },
      signal: AbortSignal.timeout(20_000),
    });
  } catch (e) {
    console.log(rouge(`  KO ${table.padEnd(24)} injoignable : ${e.cause?.code ?? e.message}`));
    continue;
  }

  joignable = true;
  const corps = await r.json().catch(() => null);
  const lignes = Array.isArray(corps) ? corps.length : 0;

  if (lignes > 0) {
    fuites++;
    details.push({ table, colonnes: Object.keys(corps[0]).join(", ") });
    console.log(rouge(`  KO ${table.padEnd(24)} http=${r.status}  ${lignes} ligne(s) LISIBLE(S) par anon`));
  } else {
    // 401/403 (droit refuse) comme 200 + tableau vide (RLS filtre tout) sont
    // deux facons legitimes de ne rien laisser sortir.
    console.log(vert(`  OK ${table.padEnd(24)} http=${r.status}  aucune ligne`));
  }
}

if (!joignable) {
  abandonner(
    `aucune table n'a repondu sur ${hote}`,
    "  Le projet existe-t-il encore ? Le .env.local de ce depot a longtemps\n" +
    "  pointe vers un projet supprime, dont le nom d'hote ne resolvait plus."
  );
}

if (fuites > 0) {
  console.log(rouge(gras(`\nKO ${fuites} table(s) lisibles par un tiers non authentifie`)));
  for (const d of details) console.log(rouge(`     ${d.table} : ${d.colonnes}`));
  console.log(
    jaune(
      "\n  Applique supabase/migrations/008_rls_partage_public.sql dans le SQL Editor,\n" +
      "  puis relance. Detail complet : docs/SECURITE-RLS.md"
    )
  );
  process.exit(1);
}

console.log(vert(gras("\nproduction etanche")));
