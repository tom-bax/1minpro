import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Garde structurelle : tout le schéma vit dans `migrations/`.
 *
 * POURQUOI. `supabase/schema.sql` vivait À CÔTÉ des migrations. `supabase db
 * push` ne l'appliquait donc jamais : sur un projet neuf, les migrations
 * 001→008 partaient sur une base sans tables et échouaient en cascade.
 *
 * Le défaut ne se voyait nulle part — le socle local, lui, appliquait ce fichier
 * à la main avant les migrations, donc tout passait en développement. Il
 * n'attendait qu'un seul moment pour se manifester : **une remise en service**,
 * c'est-à-dire précisément quand plus rien ne fonctionne.
 *
 * Un fichier SQL de schéma hors `migrations/` est soit inutile, soit un piège.
 */

const SUPABASE = join(process.cwd(), "supabase");

/**
 * Ce qui n'est pas du schéma, et pourquoi. Deux entrées, deux raisons.
 *
 * - `seed-verification.sql` : le jeu d'essai ne part jamais en production.
 * - `base-complete.sql` : un DÉRIVÉ, pas une source. Il assemble les migrations
 *   en un seul fichier, pour recréer la base d'un copier-coller et sans mot de
 *   passe. Il est GÉNÉRÉ (`npm run sql:consolide`), et `sql-consolide.test.mjs`
 *   échoue dès qu'il ne correspond plus. C'est ce mécanisme qui l'empêche de
 *   devenir le piège que ce garde-fou dénonce : un second schéma qui diverge
 *   en silence.
 *
 * N'ajouter un nom ici qu'avec sa raison ET le mécanisme qui empêche la dérive.
 */
const HORS_SCHEMA = new Set(["seed-verification.sql", "base-complete.sql"]);

/** Les migrations par numéro croissant. */
function migrationsOrdonnees(): string[] {
  return readdirSync(join(SUPABASE, "migrations"))
    .filter((f) => f.endsWith(".sql"))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
}

/**
 * Le SQL sans ses commentaires.
 *
 * Sans ce filtrage, la ligne qui EXPLIQUE pourquoi une policy a été supprimée
 * compterait comme une policy créée. Un garde-fou qui punit sa propre
 * justification pousse à effacer l'explication plutôt qu'à respecter la règle.
 */
function codeSeul(fichier: string): string {
  return readFileSync(join(SUPABASE, "migrations", fichier), "utf8")
    .split("\n")
    .filter((l) => !l.trimStart().startsWith("--"))
    .join("\n");
}

describe("le schéma est entièrement porté par les migrations", () => {
  it("ne laisse aucun fichier SQL de schéma hors de migrations/", () => {
    const egares = readdirSync(SUPABASE, { withFileTypes: true })
      .filter((e) => e.isFile() && e.name.endsWith(".sql") && !HORS_SCHEMA.has(e.name))
      .map((e) => e.name);
    expect(egares).toEqual([]);
  });

  it("le fichier consolidé se DÉCLARE généré", () => {
    // La tolérance ci-dessus ne vaut que tant que ce fichier reste un dérivé.
    // Le jour où quelqu'un l'édite à la main pour « corriger vite fait », il
    // redevient un second schéma qui diverge — exactement ce que ce garde-fou
    // existe pour empêcher. Son en-tête doit donc le dire, en toutes lettres.
    const sql = readFileSync(join(SUPABASE, "base-complete.sql"), "utf8").slice(0, 1200);
    expect(sql).toContain("FICHIER GÉNÉRÉ");
    expect(sql).toContain("npm run sql:consolide");
  });

  it("commence par une migration qui crée les tables de base", () => {
    // Sans 000, `supabase db push` sur un projet neuf appliquerait 001 sur une
    // base vide : échec en cascade, au pire moment.
    const premiere = migrationsOrdonnees()[0];
    expect(premiere).toMatch(/^000_/);
    const sql = codeSeul(premiere);
    for (const table of ["profiles", "clients", "devis", "agent_runs"]) {
      expect(sql, `table ${table}`).toContain(`create table if not exists public.${table}`);
    }
  });

  it("numérote les migrations sans trou ni doublon", () => {
    const numeros = migrationsOrdonnees().map((f) => Number(f.slice(0, 3)));
    expect(numeros).toEqual(numeros.map((_, i) => i));
  });

  it("crée toute table et tout index de façon rejouable", () => {
    // Elles s'appliquent en collant du SQL à la main autant que par la CLI :
    // une migration qui casse à mi-parcours laisse un état partiel, et c'est en
    // situation de panne qu'on la relance.
    const fautes: string[] = [];
    for (const f of migrationsOrdonnees()) {
      const sql = codeSeul(f);
      for (const m of sql.matchAll(/create table (?!if not exists)/gi)) {
        const extrait = sql.slice(m.index, m.index + 60).split("\n")[0];
        fautes.push(`${f} : « ${extrait.trim()} » sans if not exists`);
      }
      for (const m of sql.matchAll(/create index (?!if not exists)/gi)) {
        const extrait = sql.slice(m.index, m.index + 60).split("\n")[0];
        fautes.push(`${f} : « ${extrait.trim()} » sans if not exists`);
      }
    }
    expect(fautes).toEqual([]);
  });

  it("fait précéder chaque policy d'un drop — `create policy` ignore `if not exists`", () => {
    const fautes: string[] = [];
    for (const f of migrationsOrdonnees()) {
      const sql = codeSeul(f);
      for (const m of sql.matchAll(/create policy "([^"]+)"/gi)) {
        // Deux formes valables : `drop policy if exists "…"`, ou un drop
        // conditionnel dans un bloc `do $$`. Exiger la première seule ferait
        // échouer une migration parfaitement rejouable.
        const avant = sql.slice(0, m.index);
        if (!avant.includes(`drop policy if exists "${m[1]}"`) && !avant.includes(`drop policy "${m[1]}"`)) {
          fautes.push(`${f} : policy « ${m[1]} » sans drop préalable`);
        }
      }
    }
    expect(fautes).toEqual([]);
  });

  it("fait précéder chaque trigger d'un drop, pour la même raison", () => {
    const fautes: string[] = [];
    for (const f of migrationsOrdonnees()) {
      const sql = codeSeul(f);
      for (const m of sql.matchAll(/create trigger ([a-z_]+)/gi)) {
        if (!sql.includes(`drop trigger if exists ${m[1]}`)) {
          fautes.push(`${f} : trigger « ${m[1]} » sans drop préalable`);
        }
      }
    }
    expect(fautes).toEqual([]);
  });
});
