import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Garde structurelle : toute colonne nommée à Supabase existe dans le schéma.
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
 * 2026-09-05. Ce test le rend impossible à réintroduire — et couvre les TROIS
 * familles où le même défaut peut se cacher, pas seulement celle où il s'est
 * manifesté :
 *
 *   1. la LECTURE   — `.select("a, b, c")`
 *   2. le FILTRE    — `.eq("col", …)`, `.order("col")`, `.in("col", …)`…
 *   3. l'ÉCRITURE   — `.insert({ col: … })`, `.update({ … })`, `.upsert({ … })`
 *
 * Une colonne fantôme casse identiquement dans les trois cas ; n'en couvrir
 * qu'une reviendrait à condamner une porte en laissant les deux autres ouvertes.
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

type Usage = { table: string; colonne: string; ou: string };

/**
 * Le bloc de code qui appartient à UNE requête, à partir de `.from("t")`.
 *
 * Deux bornes, et il faut les DEUX. Mesuré sur ce dépôt :
 *  • une fenêtre de N caractères seule → 30 filtres attribués sur 108 : les
 *    chaînes sont longues, la plupart des filtres tombaient hors de portée ;
 *  • la fin d'instruction seule → 133 attributions pour 108 filtres, donc du
 *    double comptage, et 15 fausses accusations (`.eq("artisan_id")` d'une
 *    requête sur `prestations_catalogue` imputé à `profiles`).
 *
 * En s'arrêtant à la fin de l'instruction ET au prochain `.from(` : 108 sur
 * 108, chaque filtre attribué à une table et une seule.
 */
function blocRequete(src: string, depart: number): string {
  let profondeur = 0;
  let fin = src.length;
  for (let i = depart; i < src.length; i++) {
    const c = src[i];
    if (c === "(" || c === "[" || c === "{") profondeur++;
    else if (c === ")" || c === "]" || c === "}") {
      profondeur--;
      // Sorti de l'expression qui contenait `.from(` : la chaîne est finie.
      if (profondeur < 0) {
        fin = i;
        break;
      }
    } else if (c === ";" && profondeur === 0) {
      fin = i;
      break;
    }
  }
  const bloc = src.slice(depart, fin);
  const suivante = bloc.indexOf('.from("');
  return suivante === -1 ? bloc : bloc.slice(0, suivante);
}

/** `.from("table")…select("a, b, c")` — la forme littérale, la seule vérifiable. */
function lectures(src: string): Usage[] {
  const trouvees: Usage[] = [];
  for (const m of src.matchAll(/\.from\("(\w+)"\)/g)) {
    const table = m[1];
    const bloc = blocRequete(src, (m.index ?? 0) + m[0].length);
    const select = bloc.match(/\.select\(\s*(?:\n\s*)?"([^"]+)"/);
    if (!select) continue;
    const liste = select[1];
    if (liste.includes("*")) continue;
    for (const brute of liste.split(",")) {
      const colonne = brute.trim();
      if (!colonne) continue;
      // Les jointures imbriquées (`client:clients(nom)`) ne sont pas des
      // colonnes de la table interrogée.
      if (colonne.includes("(") || colonne.includes(":")) continue;
      trouvees.push({ table, colonne, ou: "select" });
    }
  }
  return trouvees;
}

/** Opérateurs PostgREST dont le PREMIER argument est un nom de colonne. */
const OPERATEURS = "eq|neq|gt|gte|lt|lte|is|in|like|ilike|order|contains";

/** `.eq("statut", …)`, `.order("created_at")` — le filtre casse comme la lecture. */
function filtres(src: string): Usage[] {
  const trouvees: Usage[] = [];
  for (const m of src.matchAll(/\.from\("(\w+)"\)/g)) {
    const table = m[1];
    const bloc = blocRequete(src, (m.index ?? 0) + m[0].length);
    const re = new RegExp(`\\.(${OPERATEURS})\\(\\s*"(\\w+)"`, "g");
    for (const c of bloc.matchAll(re)) {
      trouvees.push({ table, colonne: c[2], ou: `.${c[1]}()` });
    }
  }
  return trouvees;
}

/** Corps de l'objet littéral ouvert juste après `depart`, accolades équilibrées. */
function objetLitteral(src: string, depart: number): string | null {
  const i = src.indexOf("{", depart);
  // Trop loin : l'argument n'est pas un littéral (une variable, un appel). On
  // ne conclut rien plutôt que de deviner.
  if (i === -1 || i - depart > 20) return null;
  let profondeur = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === "{") profondeur++;
    else if (src[j] === "}") {
      profondeur--;
      if (profondeur === 0) return src.slice(i + 1, j);
    }
  }
  return null;
}

/** Clés de PREMIER niveau : celles qui deviendront des colonnes. */
function clesNiveau1(corps: string): string[] {
  const cles: string[] = [];
  let profondeur = 0;
  let debutElement = true;
  for (let i = 0; i < corps.length; i++) {
    const c = corps[i];
    if (c === "{" || c === "[" || c === "(") profondeur++;
    else if (c === "}" || c === "]" || c === ")") profondeur--;
    if (profondeur !== 0) continue;
    if (c === ",") {
      debutElement = true;
      continue;
    }
    if (!debutElement) continue;
    const reste = corps.slice(i);
    const paire = reste.match(/^\s*(\w+)\s*:/);
    if (paire) {
      cles.push(paire[1]);
      i += paire[0].length - 1;
      debutElement = false;
      continue;
    }
    // `...payload` : le contenu est inconnu ici, on ne prétend pas le juger.
    if (/^\s*\.\.\./.test(reste)) {
      debutElement = false;
      continue;
    }
    if (!/\s/.test(c)) debutElement = false;
  }
  return cles;
}

/** `.insert({ … })`, `.update({ … })`, `.upsert({ … })` — l'écriture aussi. */
function ecritures(src: string): Usage[] {
  const trouvees: Usage[] = [];
  for (const m of src.matchAll(/\.from\("(\w+)"\)/g)) {
    const table = m[1];
    const debutBloc = (m.index ?? 0) + m[0].length;
    const bloc = blocRequete(src, debutBloc);
    const ecriture = bloc.match(/\.(insert|update|upsert)\(/);
    if (!ecriture) continue;
    const corps = objetLitteral(src, debutBloc + (ecriture.index ?? 0) + ecriture[0].length - 1);
    if (corps === null) continue;
    for (const colonne of clesNiveau1(corps)) {
      trouvees.push({ table, colonne, ou: `.${ecriture[1]}()` });
    }
  }
  return trouvees;
}

/**
 * Fonctions SQL appelables par `.rpc()`, avec le nom de leurs paramètres.
 *
 * QUATRIÈME FAMILLE, et exactement le même défaut. `.rpc("next_facture_numero",
 * { p_artisan, p_annee })` est une chaîne et un objet : personne ne les vérifie.
 * Renommer la fonction — ou un seul de ses paramètres — compile parfaitement et
 * casse à l'exécution, au moment précis où l'artisan attribue un numéro de
 * séquence légale à sa facture.
 */
function fonctionsRpc(): Map<string, Set<string>> {
  const fonctions = new Map<string, Set<string>>();
  const fichiers = readdirSync(MIGRATIONS)
    .filter((f) => f.endsWith(".sql"))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));

  for (const f of fichiers) {
    const sql = readFileSync(join(MIGRATIONS, f), "utf8")
      .split("\n")
      .filter((l) => !l.trimStart().startsWith("--"))
      .join("\n");
    for (const m of sql.matchAll(/create (?:or replace )?function public\.(\w+)\s*\(([^)]*)\)/gi)) {
      const [, nom, signature] = m;
      const params = new Set<string>();
      for (const brut of signature.split(",")) {
        // `p_artisan uuid` → `p_artisan`. Un paramètre sans type n'existe pas
        // en PL/pgSQL : on n'invente rien.
        const nomParam = brut.trim().match(/^(\w+)\s+\S/);
        if (nomParam) params.add(nomParam[1]);
      }
      fonctions.set(nom, params);
    }
  }
  return fonctions;
}

/** `.rpc("nom", { cle: … })` — la forme littérale, la seule vérifiable. */
function appelsRpc(src: string): Array<{ nom: string; cles: string[] }> {
  const trouves: Array<{ nom: string; cles: string[] }> = [];
  for (const m of src.matchAll(/\.rpc\(\s*"(\w+)"\s*,/g)) {
    const nom = m[1];
    const corps = objetLitteral(src, (m.index ?? 0) + m[0].length - 1);
    if (corps === null) continue;
    trouves.push({ nom, cles: clesNiveau1(corps) });
  }
  return trouves;
}

const SCHEMA = colonnesParTable();
const RPC = fonctionsRpc();
const FICHIERS = sources(join(RACINE, "src")).map((chemin) => ({
  chemin,
  src: readFileSync(chemin, "utf8"),
}));

function releverToutes(extraire: (src: string) => Usage[]): string[] {
  const fautes: string[] = [];
  for (const { chemin, src } of FICHIERS) {
    for (const { table, colonne, ou } of extraire(src)) {
      const connues = SCHEMA.get(table);
      if (!connues) continue; // table non extraite : on ne conclut pas
      if (!connues.has(colonne)) {
        fautes.push(`${chemin.replace(RACINE, "")} → ${ou} ${table}.${colonne}`);
      }
    }
  }
  return fautes;
}

function compter(extraire: (src: string) => Usage[]): number {
  return FICHIERS.reduce((n, f) => n + extraire(f.src).length, 0);
}

describe("colonnes nommées à Supabase", () => {
  // ── Anti-vacuité ──────────────────────────────────────────────────────────
  // Un extracteur qui cesse de trouver quoi que ce soit rendrait les trois
  // tests suivants verts pour toujours, en ne mesurant plus rien. Les seuils
  // sont volontairement bas : ils dénoncent l'effondrement, pas la variation.

  it("connaît le schéma des tables principales", () => {
    for (const table of ["profiles", "devis", "factures", "prestations_catalogue"]) {
      expect(SCHEMA.get(table)?.size ?? 0, table).toBeGreaterThan(3);
    }
  });

  // Trois assertions séparées : groupées, la première qui tombe masque les
  // deux autres, et on croit à un seul extracteur cassé quand il y en a trois.
  it("voit encore les colonnes LUES (232 mesurées)", () => {
    expect(compter(lectures)).toBeGreaterThan(150);
  });

  it("voit encore les colonnes FILTRÉES (108 mesurées)", () => {
    expect(compter(filtres)).toBeGreaterThan(80);
  });

  it("voit encore les colonnes ÉCRITES (121 mesurées)", () => {
    expect(compter(ecritures)).toBeGreaterThan(80);
  });

  // ── Le contrôle lui-même ──────────────────────────────────────────────────

  it("ne LIT aucune colonne absente du schéma", () => {
    expect(releverToutes(lectures)).toEqual([]);
  });

  it("ne FILTRE sur aucune colonne absente du schéma", () => {
    expect(releverToutes(filtres)).toEqual([]);
  });

  it("n'ÉCRIT dans aucune colonne absente du schéma", () => {
    expect(releverToutes(ecritures)).toEqual([]);
  });

  // ── Quatrième famille : les fonctions SQL appelées par `.rpc()` ───────────

  it("voit encore les fonctions SQL et leurs appels", () => {
    expect(RPC.size, "aucune fonction SQL extraite des migrations").toBeGreaterThan(2);
    const appels = FICHIERS.reduce((n, f) => n + appelsRpc(f.src).length, 0);
    expect(appels, "aucun appel .rpc() trouvé").toBeGreaterThan(2);
  });

  it("n'APPELLE aucune fonction SQL absente, ni aucun paramètre inconnu", () => {
    const fautes: string[] = [];
    for (const { chemin, src } of FICHIERS) {
      for (const { nom, cles } of appelsRpc(src)) {
        const params = RPC.get(nom);
        if (!params) {
          fautes.push(`${chemin.replace(RACINE, "")} → .rpc() ${nom}() n'existe pas`);
          continue;
        }
        for (const cle of cles) {
          if (cle === "...spread") continue;
          if (!params.has(cle)) {
            fautes.push(`${chemin.replace(RACINE, "")} → .rpc() ${nom}(${cle}) — paramètre inconnu`);
          }
        }
      }
    }
    expect(fautes).toEqual([]);
  });
});
