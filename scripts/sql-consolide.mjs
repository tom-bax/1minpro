import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Assemble les migrations en UN fichier, à coller dans le SQL Editor Supabase.
 *
 * POURQUOI CE FICHIER EXISTE. Recréer la base de production demande d'appliquer
 * dix migrations dans l'ordre. Par la CLI c'est une commande (`supabase db
 * push`), mais elle réclame le mot de passe de la base. Par le dashboard, c'est
 * dix copier-coller — et dix occasions d'en sauter un. En sauter un seul suffit
 * à reproduire le défaut #128 : sans `009`, la colonne `tva_intra` manque et
 * **aucune facture ne peut être imprimée**, sans qu'aucune page ne plante.
 *
 * POURQUOI IL EST GÉNÉRÉ, ET NON ÉCRIT À LA MAIN. Une copie entretenue
 * manuellement se périme au premier ajout de migration. C'est exactement ce qui
 * était arrivé à `GO-LIVE.md`, qui listait du SQL s'arrêtant à `006` et aurait
 * laissé une base neuve incomplète. `base-complete.test.ts` échoue si le
 * fichier committé ne correspond plus aux migrations.
 *
 * CE QU'IL NE CONTIENT PAS : les `grant` que `db-local.mjs` rejoue. Ceux-là ne
 * servent qu'en local, où le schéma `public` est détruit puis recréé — ce qui
 * efface les droits que Supabase pose par défaut. Sur un projet neuf, ils sont
 * déjà là ; les rejouer serait au mieux inutile.
 *
 *   Régénérer :  npm run sql:consolide
 */

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
export const MIGRATIONS = join(RACINE, "supabase", "migrations");
export const CIBLE = join(RACINE, "supabase", "base-complete.sql");

/** Les migrations, dans l'ordre de production. */
export function migrationsOrdonnees() {
  return readdirSync(MIGRATIONS)
    .filter((f) => f.endsWith(".sql"))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
}

/** Le contenu attendu du fichier consolidé. Pur : sert au script ET au test. */
export function construireSql() {
  const fichiers = migrationsOrdonnees();
  const entete = [
    "-- ══════════════════════════════════════════════════════════════════════",
    "--  1minpro — base de données complète, à coller dans le SQL Editor.",
    "--",
    "--  FICHIER GÉNÉRÉ. Ne pas le modifier à la main : toute retouche serait",
    "--  perdue à la prochaine exécution de `npm run sql:consolide`, et un test",
    "--  échoue s'il ne correspond plus aux migrations.",
    "--",
    `--  Contient les ${fichiers.length} migrations de supabase/migrations/, dans l'ordre.`,
    "--  Toutes sont rejouables : l'exécuter deux fois n'abîme rien.",
    "--",
    "--  Après exécution, vérifier dans le même éditeur (doit rendre 11, 1, 1) :",
    "--    select count(*) from information_schema.tables",
    "--     where table_schema='public' and table_name in ('profiles','clients',",
    "--       'devis','devis_versions','devis_compteurs','prestations_catalogue',",
    "--       'materiaux','agent_runs','factures','facture_compteurs',",
    "--       'prix_observations');",
    "--    select count(*) from information_schema.columns",
    "--     where table_name='profiles' and column_name='tva_intra';",
    "--    select count(*) from pg_trigger where tgname='on_auth_user_created';",
    "-- ══════════════════════════════════════════════════════════════════════",
    "",
  ].join("\n");

  const corps = fichiers
    .map((f) => {
      const sql = readFileSync(join(MIGRATIONS, f), "utf8").trimEnd();
      return [
        "",
        "-- ──────────────────────────────────────────────────────────────────────",
        `-- ${f}`,
        "-- ──────────────────────────────────────────────────────────────────────",
        "",
        sql,
        "",
      ].join("\n");
    })
    .join("\n");

  return entete + corps;
}

// Exécution directe : (ré)écrit le fichier. Le test, lui, IMPORTE ce module —
// il ne doit rien écrire. On compare les noms de fichier plutôt que les chemins
// complets : sous Windows, `import.meta.url` et `process.argv[1]` ne s'écrivent
// pas pareil (file:/// contre C:\), et la comparaison échouait en silence.
if ((process.argv[1] ?? "").replace(/\\/g, "/").endsWith("scripts/sql-consolide.mjs")) {
  const sql = construireSql();
  writeFileSync(CIBLE, sql, "utf8");
  console.log(`\n  ${migrationsOrdonnees().length} migrations assemblées`);
  console.log(`  → supabase/base-complete.sql (${Math.round(sql.length / 1024)} ko)\n`);
}
