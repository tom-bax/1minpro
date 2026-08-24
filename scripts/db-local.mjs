#!/usr/bin/env node
/**
 * Socle Supabase LOCAL — applique le SQL du dépôt dans l'ordre de production.
 *
 *   node scripts/db-local.mjs --reinitialiser   schema.sql + 001→008 + jeu d'essai
 *   node scripts/db-local.mjs --volume          porte la liste au-dela de 1000 lignes
 *   node scripts/db-local.mjs --rejouer         rejoue les migrations (idempotence)
 *   node scripts/db-local.mjs --auditer-rls     lit pg_policies sur la VRAIE base
 *   node scripts/db-local.mjs --sonder-anon     requête HTTP réelle en rôle anon
 *   node scripts/db-local.mjs --identifiants    imprime l'env du stack local
 *
 * POURQUOI UN SOCLE LOCAL. Deux vérifications étaient impossibles sans base :
 * l'exécution réelle des migrations (la 008 n'avait jamais rencontré un
 * Postgres) et la mesure des écrans authentifiés dans un vrai navigateur. Le
 * faire en local plutôt qu'en production n'est pas un pis-aller : aucune ligne
 * écrite chez l'artisan, aucun email déclenché, aucun cron réveillé.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
const SUPA = join(RACINE, "supabase");
const CONTENEUR = "supabase_db_1minpro-app";
const API = "http://127.0.0.1:54621";

const vert = (s) => `[32m${s}[0m`;
const rouge = (s) => `[31m${s}[0m`;
const jaune = (s) => `[33m${s}[0m`;
const gras = (s) => `[1m${s}[0m`;

function psql(sql) {
  const r = spawnSync(
    "docker",
    ["exec", "-i", CONTENEUR, "psql", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres", "-q"],
    { input: sql, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }
  );
  const sortie = (r.stdout || "") + (r.stderr || "");
  if (r.status !== 0) {
    console.error(rouge(sortie.slice(-3000)));
    throw new Error(`psql sort en ${r.status}`);
  }
  return sortie;
}

/** Une valeur unique, sans en-tête ni décor. */
function valeur(sql) {
  const r = spawnSync(
    "docker",
    ["exec", "-i", CONTENEUR, "psql", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres",
     "-t", "-A", "-c", sql],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }
  );
  if (r.status !== 0) {
    console.error(rouge(((r.stdout || "") + (r.stderr || "")).slice(-2000)));
    throw new Error(`psql sort en ${r.status}`);
  }
  return (r.stdout || "").trim();
}

function migrationsOrdonnees() {
  return readdirSync(join(SUPA, "migrations"))
    .filter((f) => f.endsWith(".sql"))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
}

/**
 * Droits par défaut de Supabase sur le schéma `public`.
 *
 * CE BLOC DÉCIDE DE LA VALIDITÉ DE TOUTE LA VÉRIFICATION. `drop schema public
 * cascade` détruit aussi les GRANT posés par Supabase pour `anon`,
 * `authenticated` et `service_role`. Sans eux, une sonde anonyme ne lit rien —
 * quelle que soit la RLS — et l'audit rendrait un vert qui ne prouve RIEN.
 * On les restaure donc à l'identique avant de conclure quoi que ce soit.
 */
const DROITS_SUPABASE = `
grant usage on schema public to postgres, anon, authenticated, service_role;
grant all on all tables    in schema public to postgres, anon, authenticated, service_role;
grant all on all routines  in schema public to postgres, anon, authenticated, service_role;
grant all on all sequences in schema public to postgres, anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on tables    to postgres, anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on routines  to postgres, anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on sequences to postgres, anon, authenticated, service_role;
`;

function appliquerSocle() {
  console.log(gras("\nApplication du SQL du depot, dans l'ordre de production\n"));

  psql("drop schema if exists public cascade; create schema public;");
  psql(DROITS_SUPABASE);
  console.log(`  ${vert("OK")} schema public remis a neuf, droits Supabase restaures`);

  psql(readFileSync(join(SUPA, "schema.sql"), "utf8"));
  console.log(`  ${vert("OK")} schema.sql`);

  for (const m of migrationsOrdonnees()) {
    psql(readFileSync(join(SUPA, "migrations", m), "utf8"));
    console.log(`  ${vert("OK")} ${m}`);
  }
  // Les tables créées APRÈS le grant global n'en héritent que par les default
  // privileges ci-dessus ; on repasse pour les objets déjà existants.
  psql(DROITS_SUPABASE);
}

/** Jeu d'essai : un artisan installé, de quoi remplir chaque écran. */
function poserJeuDEssai() {
  psql(readFileSync(join(SUPA, "seed-verification.sql"), "utf8"));
  const n = valeur("select count(*) from public.devis;");
  const f = valeur("select count(*) from public.factures;");
  const p = valeur("select count(*) from public.prestations_catalogue;");
  console.log(`  ${vert("OK")} jeu d'essai : ${n} devis, ${f} factures, ${p} prestations`);
  if (Number(n) < 1) throw new Error("jeu d'essai vide : rien a mesurer");
}

function auditerRls() {
  console.log(gras("\nRLS telle que la BASE l'applique (pg_policies), pas telle que le depot l'ecrit\n"));

  const sansRls = valeur(
    "select coalesce(string_agg(c.relname, ', ' order by c.relname), '') " +
    "from pg_class c join pg_namespace n on n.oid = c.relnamespace " +
    "where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;"
  );

  const ouvertes = valeur(
    "select coalesce(string_agg(tablename || '.' || policyname, ', ' order by tablename), '') " +
    "from pg_policies where schemaname = 'public' " +
    "and coalesce(qual, '') not like '%auth.uid()%' " +
    "and coalesce(qual, '') not like '%auth.jwt()%' " +
    "and coalesce(with_check, '') not like '%auth.uid()%' " +
    "and coalesce(with_check, '') not like '%auth.jwt()%';"
  );

  const tables = valeur(
    "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace " +
    "where n.nspname='public' and c.relkind='r';"
  );
  const policies = valeur("select count(*) from pg_policies where schemaname='public';");
  console.log(`  ${tables} tables, ${policies} policies lues en base`);

  // Un audit qui n'inspecte rien rendrait un vert sans valeur.
  if (Number(tables) < 11) throw new Error(`seulement ${tables} tables : le socle n'est pas applique`);

  if (sansRls) {
    console.log(rouge(`  KO tables sans RLS : ${sansRls}`));
    process.exit(1);
  }
  console.log(`  ${vert("OK")} toutes les tables ont RLS active`);

  if (ouvertes) {
    console.log(rouge(`  KO policies non contraintes : ${ouvertes}`));
    process.exit(1);
  }
  console.log(`  ${vert("OK")} aucune policy ne decide sur le seul contenu de la ligne`);
  console.log(vert(gras("aucune policy non contrainte en base")));
}

/**
 * Lit une clé du `supabase status` local.
 *
 * On PARSE le JSON au lieu de chercher un motif dedans : une expression
 * régulière qui ne matche pas rendrait `undefined`, et l'application
 * démarrerait avec une variable vide — ce qui produit un 500 au corps vide et
 * ressemble trait pour trait à un défaut du produit.
 *
 * Ces clés sont les clés de démo publiques de Supabase, identiques sur toutes
 * les installations locales. Elles n'ouvrent rien d'autre que cette base jetable.
 */
function cleLocale(nom) {
  const r = spawnSync("npx", ["-y", "supabase@latest", "status", "-o", "json"], {
    cwd: RACINE, encoding: "utf8", shell: true, maxBuffer: 8 * 1024 * 1024,
  });
  const sortie = (r.stdout || "") + (r.stderr || "");
  // Le JSON est INDENTÉ sur plusieurs lignes, et précédé de lignes de service
  // (`npm notice`, services arrêtés). On découpe donc du premier `{` au dernier
  // `}` plutôt que de chercher « la ligne qui commence par { » — qui ne ramenait
  // que l'accolade seule.
  const debut = sortie.indexOf("{");
  const fin = sortie.lastIndexOf("}");
  if (debut === -1 || fin <= debut) {
    throw new Error("statut du stack local illisible — est-il demarre ?");
  }

  let etat;
  try {
    etat = JSON.parse(sortie.slice(debut, fin + 1));
  } catch {
    throw new Error("statut du stack local illisible (JSON invalide)");
  }
  const valeur = etat[nom];
  if (typeof valeur !== "string" || valeur.length === 0) {
    throw new Error(`cle locale ${nom} absente du statut — le stack est-il demarre ?`);
  }
  return valeur;
}

const cleAnon = () => cleLocale("ANON_KEY");

async function lireEnAnon(table, anon) {
  const r = await fetch(`${API}/rest/v1/${table}?select=id&limit=1`, {
    headers: { apikey: anon, Authorization: `Bearer ${anon}` },
  });
  const corps = await r.json().catch(() => null);
  return { status: r.status, lignes: Array.isArray(corps) ? corps.length : 0 };
}

const TABLES_SENSIBLES = [
  "devis", "profiles", "clients", "factures", "devis_versions",
  "prestations_catalogue", "materiaux", "prix_observations", "agent_runs",
];

async function sonderAnon() {
  console.log(gras("\nSonde en role anon — une vraie requete HTTP, comme un tiers la ferait\n"));
  const anon = cleAnon();

  // ── CONTRÔLE POSITIF ────────────────────────────────────────────────────
  // Avant de croire un « anon ne lit rien », on prouve que la sonde SAIT voir
  // une fuite. Sans ce contrôle, un droit manquant, une URL fausse ou un stack
  // éteint produiraient le même silence qu'une base parfaitement étanche.
  psql('create policy "sonde_controle_positif" on public.devis for select using (true);');
  const fuite = await lireEnAnon("devis", anon);
  psql('drop policy "sonde_controle_positif" on public.devis;');

  if (fuite.lignes < 1) {
    console.log(rouge(`  KO controle positif MUET (http=${fuite.status})`));
    console.log("      Une policy ouverte a ete posee volontairement, et rien n'est sorti.");
    console.log("      Tant que ce controle ne parle pas, un « anon ne lit rien » ne prouve rien.");
    process.exit(1);
  }
  console.log(`  ${vert("OK")} controle positif : avec une policy ouverte, anon lit ${fuite.lignes} ligne(s)`);

  // ── LA MESURE ───────────────────────────────────────────────────────────
  let fuites = 0;
  for (const t of TABLES_SENSIBLES) {
    const r = await lireEnAnon(t, anon);
    const ok = r.lignes === 0;
    console.log(`  ${ok ? vert("OK") : rouge("KO")} ${t.padEnd(24)} http=${String(r.status).padEnd(4)} lignes=${r.lignes}`);
    if (!ok) fuites++;
  }
  if (fuites > 0) {
    console.log(rouge(gras(`\nKO ${fuites} table(s) lisibles par anon`)));
    process.exit(1);
  }
  console.log(vert(gras("\nanon ne lit rien")));
}

/** Empreinte de l'état RLS : nom, commande et prédicats de chaque policy. */
const EMPREINTE_POLICIES =
  "select coalesce(md5(string_agg(t, '|' order by t)), 'vide') from (" +
  "select tablename || ':' || policyname || ':' || cmd || ':' || " +
  "coalesce(qual,'') || ':' || coalesce(with_check,'') as t " +
  "from pg_policies where schemaname='public') s;";

const COMPTE_TABLES =
  "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace " +
  "where n.nspname='public' and c.relkind='r';";

function rejouerMigrations() {
  console.log(gras("\nRejeu des migrations — l'idempotence se prouve, elle ne se commente pas\n"));

  const avant = valeur(EMPREINTE_POLICIES);
  const tablesAvant = valeur(COMPTE_TABLES);
  if (Number(tablesAvant) < 11) throw new Error("socle absent : rien a rejouer");

  for (const m of migrationsOrdonnees()) {
    psql(readFileSync(join(SUPA, "migrations", m), "utf8"));
    console.log(`  ${vert("OK")} ${m} rejouee sans erreur`);
  }

  const apres = valeur(EMPREINTE_POLICIES);
  const tablesApres = valeur(COMPTE_TABLES);

  console.log(`\n  empreinte des policies avant : ${avant}`);
  console.log(`  empreinte des policies apres : ${apres}`);
  if (avant !== apres) {
    console.log(rouge("  KO le rejeu a CHANGE l'etat des policies"));
    process.exit(1);
  }
  if (tablesAvant !== tablesApres) {
    console.log(rouge(`  KO le rejeu a change le nombre de tables (${tablesAvant} puis ${tablesApres})`));
    process.exit(1);
  }
  console.log(vert(gras("\nmigrations rejouables")));
}


/**
 * Depasse le plafond de 1000 lignes, pour mesurer la pagination pour de vrai.
 *
 * Le defaut d'origine ne se voyait qu'au-dela du millier : en dessous, tout
 * paraissait juste. Une verification qui ne franchit jamais ce seuil ne prouve
 * rien sur le cas qu'on a corrige.
 */
function poserDuVolume() {
  const cible = 1250;
  console.log("");
  console.log(gras("Volume : porter la liste de devis au-dela du plafond de 1000"));
  console.log("");

  psql(`
    insert into public.devis (id, artisan_id, client_id, numero, statut, contenu,
                              total_ht, total_ttc, created_at)
    select
      ('44444444-4444-4444-8444-' || lpad(i::text, 12, '0'))::uuid,
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222221',
      'DEV-2025-' || lpad(i::text, 5, '0'),
      'accepte',
      jsonb_build_object(
        'titre', 'Chantier archive ' || i,
        'description_travaux', 'Ligne de volume pour la verification de pagination.',
        'lignes', jsonb_build_array(jsonb_build_object(
          'description', 'Cloison BA13', 'quantite', 10, 'unite', 'm2',
          'prix_unitaire_ht', 42.5, 'tva', 10, 'total_ht', 425)),
        'total_ht', 425, 'total_tva', 42.5, 'total_ttc', 467.5, 'validite_jours', 30
      ),
      425, 467.5,
      now() - ((i + 100) || ' days')::interval
    from generate_series(1, ${cible}) as i
    on conflict do nothing;
  `);

  const n = valeur("select count(*) from public.devis;");
  console.log(`  ${vert("OK")} ${n} devis en base`);
  if (Number(n) <= 1000) throw new Error(`${n} devis : le plafond de 1000 n'est pas franchi`);
  console.log(vert(gras("volume pose")));
}

// ── Entrée ──────────────────────────────────────────────────────────────────
const arg = process.argv[2] ?? "--reinitialiser";
try {
  if (arg === "--reinitialiser") {
    appliquerSocle();
    poserJeuDEssai();
    console.log(vert(gras("\nsocle local pret")));
  } else if (arg === "--volume") {
    poserDuVolume();
  } else if (arg === "--rejouer") {
    rejouerMigrations();
  } else if (arg === "--auditer-rls") {
    auditerRls();
  } else if (arg === "--sonder-anon") {
    await sonderAnon();
  } else if (arg === "--identifiants") {
    // Les TROIS variables : sans la cle service_role, les routes PDF et le
    // partage public levent une erreur de validation d'environnement et
    // repondent 500 avec un corps VIDE — ce qui ressemble a un defaut du
    // produit alors que c'est un environnement incomplet.
    console.log(`NEXT_PUBLIC_SUPABASE_URL=${API}`);
    console.log(`NEXT_PUBLIC_SUPABASE_ANON_KEY=${cleLocale("ANON_KEY")}`);
    console.log(`SUPABASE_SERVICE_ROLE_KEY=${cleLocale("SERVICE_ROLE_KEY")}`);
  } else {
    console.error(`option inconnue : ${arg}`);
    process.exit(2);
  }
} catch (e) {
  console.error(rouge(`\nKO ${e.message}`));
  console.error(jaune("  Le stack local est-il demarre ? -> npx supabase start"));
  process.exit(1);
}
