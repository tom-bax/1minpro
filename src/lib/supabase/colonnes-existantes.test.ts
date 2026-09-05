import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Garde structurelle : toute colonne demandée existe dans le schéma.
 *
 * POURQUOI. `/api/factures/[id]/pdf` demandait `tva_intra` sur `profiles`. La
 * colonne n'a jamais existé : PostgREST renvoyait une erreur, et **aucune
 * facture ne pouvait être imprimée en PDF** — un document légal — depuis
 * l'origine du produit.
 *
 * Rien ne pouvait l'attraper. Le code compile : une chaîne de caractères passée
 * à `.select()` n'est vérifiée par personne. Et la route échouait POLIMENT,
 * avec « Tes informations n'ont pas pu être chargées » : la panne ressemblait
 * trait pour trait à un incident passager.
 *
 * Le défaut n'a été trouvé qu'en générant une facture pour de vrai, le
 * 2026-09-05. Ce test le rend impossible à réintroduire.
 */

const RACINE = process.cwd();
const MIGRATIONS = join(RACINE, "supabase", "migrations");

/** Colonnes déclarées pour chaque table, dans l'ordre des migrations. */
function colonnesParTable(): Map<string, Set<string>> {
  const tables = new Map<string, Set<string>>();
  const fichiers = readdirSync(MIGRATIONS)
    .filter((f) => f.endsWith(".sql"))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));

  for (const f of fichiers) {
    const sql = readFileSync(join(MIGRATIONS, f), "utf8")
      .split("\n")
      .filter((l) => !l.trimStart().startsWith("--"))
      .join("\n");

    // `create table [if not exists] public.<nom> ( ... );`
    for (const m of sql.matchAll(/create table (?:if not exists )?public\.(\w+)\s*\(([\s\S]*?)\n\);/gi)) {
      const nom = m[1];
      const corps = m[2];
      const colonnes = tables.get(nom) ?? new Set();
      for (const ligne of corps.split("\n")) {
        const t = ligne.trim();
        // Une définition de colonne commence par son nom ; on écarte les
        // contraintes de table, qui n'en sont pas.
        if (/^(primary|foreign|unique|check|constraint)\b/i.test(t)) continue;
        const nomColonne = t.match(/^(\w+)\s+\S/);
        if (nomColonne) colonnes.add(nomColonne[1]);
      }
      tables.set(nom, colonnes);
    }

    // `alter table public.<nom> add column …, add column …;`
    //
    // Une seule instruction ajoute souvent PLUSIEURS colonnes, sur autant de
    // lignes. Ne capter que la première en laissait douze sur le carreau — et
    // le test dénonçait alors des colonnes parfaitement existantes.
    for (const m of sql.matchAll(/alter table (?:if exists )?public\.(\w+)([\s\S]*?);/gi)) {
      const [, nom, corps] = m;
      const colonnes = tables.get(nom) ?? new Set();
      let ajoutee = false;
      for (const c of corps.matchAll(/add column (?:if not exists )?(\w+)/gi)) {
        colonnes.add(c[1]);
        ajoutee = true;
      }
      if (ajoutee) tables.set(nom, colonnes);
    }
  }
  return tables;
}

/** Fichiers source susceptibles d'interroger la base. */
function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const chemin = join(dir, e.name);
    if (e.isDirectory()) return sources(chemin);
    if (!/\.tsx?$/.test(e.name) || e.name.includes(".test.")) return [];
    return [chemin];
  });
}

/** `.from("table")…select("a, b, c")` — la forme littérale, la seule vérifiable. */
function selectionsLitterales(src: string): Array<{ table: string; colonnes: string[] }> {
  const trouvees = [];
  for (const m of src.matchAll(/\.from\("(\w+)"\)([\s\S]{0,400}?)\.select\(\s*(?:\n\s*)?"([^"]+)"/g)) {
    const [, table, entreDeux, liste] = m;
    // Une autre requête entre les deux : on ne saurait pas à quelle table
    // appartient la sélection. On préfère ne rien dire que dire faux.
    if (entreDeux.includes(".from(")) continue;
    if (liste.includes("*")) continue;
    const colonnes = liste
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean)
      // Les jointures imbriquées (`client:clients(nom)`) ne sont pas des
      // colonnes de la table interrogée.
      .filter((c) => !c.includes("(") && !c.includes(":"));
    if (colonnes.length) trouvees.push({ table, colonnes });
  }
  return trouvees;
}

const SCHEMA = colonnesParTable();
const FICHIERS = sources(join(RACINE, "src"));

describe("colonnes demandées à Supabase", () => {
  it("connaît le schéma des tables principales", () => {
    // Si l'extraction cesse de trouver les tables, le test passerait à vide.
    for (const table of ["profiles", "devis", "factures", "prestations_catalogue"]) {
      expect(SCHEMA.get(table)?.size ?? 0, table).toBeGreaterThan(3);
    }
  });

  it("ne demande aucune colonne absente du schéma", () => {
    const fautes: string[] = [];
    for (const fichier of FICHIERS) {
      const src = readFileSync(fichier, "utf8");
      for (const { table, colonnes } of selectionsLitterales(src)) {
        const connues = SCHEMA.get(table);
        if (!connues) continue; // table non extraite : on ne conclut pas
        for (const colonne of colonnes) {
          if (!connues.has(colonne)) {
            fautes.push(`${fichier.replace(RACINE, "")} → ${table}.${colonne}`);
          }
        }
      }
    }
    expect(fautes).toEqual([]);
  });
});
