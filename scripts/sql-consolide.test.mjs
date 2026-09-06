import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { construireSql, migrationsOrdonnees, CIBLE } from "./sql-consolide.mjs";

/**
 * Le fichier consolidé correspond-il TOUJOURS aux migrations ?
 *
 * POURQUOI. `supabase/base-complete.sql` sert à recréer la base de production
 * en un seul copier-coller. Une copie qui se périme est pire qu'une absence de
 * copie : c'est exactement ce qui était arrivé à `GO-LIVE.md`, dont le SQL
 * s'arrêtait à la migration `006`. Le suivre sur un projet neuf laissait la
 * base sans `tva_intra` — donc **aucune facture imprimable** (#128) — et sans
 * la RLS du partage public.
 *
 * Ajouter une migration sans régénérer ce fichier fait donc échouer ce test,
 * avec la commande à lancer. C'est le seul moyen d'empêcher la même dérive.
 */

/** CRLF → LF. Le contenu compte, la façon dont git l'a posé sur le disque non. */
function normaliserFins(texte) {
  return texte.replace(/\r\n/g, "\n");
}

describe("supabase/base-complete.sql", () => {
  it("existe", () => {
    expect(existsSync(CIBLE), "fichier absent — lancer : npm run sql:consolide").toBe(true);
  });

  it("correspond exactement aux migrations du dépôt", () => {
    // Fins de ligne normalisées des DEUX côtés. Git matérialise ce fichier en
    // CRLF sous Windows (`core.autocrlf`) alors que le générateur écrit en LF :
    // sans ça, le test échouait à chaque `git checkout` sur une différence qui
    // n'en est pas une. Un garde-fou qui crie au loup finit par être ignoré —
    // et celui-ci protège la recréation de la base de production.
    const surLeDisque = normaliserFins(readFileSync(CIBLE, "utf8"));
    const attendu = normaliserFins(construireSql());
    // Message explicite : sans lui, on lit « deux chaînes diffèrent » sur
    // 36 ko de SQL et on cherche longtemps.
    expect(
      surLeDisque === attendu,
      "le fichier consolidé ne correspond plus aux migrations — lancer : npm run sql:consolide"
    ).toBe(true);
  });

  it("contient CHAQUE migration, nommément", () => {
    const sql = readFileSync(CIBLE, "utf8");
    const manquantes = migrationsOrdonnees().filter((m) => !sql.includes(m));
    expect(manquantes).toEqual([]);
  });

  it("porte les marqueurs qui prouvent qu'il est complet", () => {
    // Trois repères choisis parce que leur absence est INVISIBLE à l'usage :
    // le produit démarre, les pages répondent, et le défaut ne se voit qu'au
    // moment où l'artisan imprime une facture ou crée son compte.
    const sql = readFileSync(CIBLE, "utf8");
    expect(sql, "colonne tva_intra (009) — sans elle, aucune facture imprimable").toContain(
      "tva_intra"
    );
    expect(sql, "déclencheur de création de profil (000)").toContain("on_auth_user_created");
    expect(sql, "RLS du partage public (008)").toContain("devis public read by token");
  });

  it("n'embarque pas les droits réservés au socle local", () => {
    // `db-local.mjs` rejoue des `grant` parce qu'il DÉTRUIT le schéma public.
    // Sur un projet Supabase neuf, ces droits existent déjà : les inclure ici
    // laisserait croire qu'ils font partie du schéma du produit.
    const sql = readFileSync(CIBLE, "utf8");
    expect(sql).not.toContain("alter default privileges");
  });
});
