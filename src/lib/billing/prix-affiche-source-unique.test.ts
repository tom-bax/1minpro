import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * LE DÉFAUT QUE CETTE GARDE FERME.
 *
 * `plan.ts` se présente comme la « source unique de vérité du prix affiché »,
 * et son en-tête raconte pourquoi : « 29 € » était auparavant codé en dur dans
 * `tarifs.tsx`. Le module a été créé pour fermer ça.
 *
 * Il ne l'avait pas fermé. La FAQ de `demo/_components/landing.tsx` annonçait
 * toujours « Le plan Pro est affiché à 29 € HT par mois » — en dur, hors de
 * toute source de vérité. Et ce montant n'a **jamais existé côté Stripe** : le
 * compte facture 19,90 €. Un visiteur lisait donc un prix inventé, sur la page
 * la plus visitée du site.
 *
 * Une source unique de vérité que rien ne fait respecter n'est pas une source
 * unique de vérité : c'est une intention. Ce test la rend exécutoire.
 *
 * CE QU'IL INTERDIT, ET SEULEMENT ÇA : un montant en euros suivi de sa base de
 * taxation (`12 € HT`, `34,80 € TTC`) écrit littéralement dans un composant
 * d'interface. Le motif est volontairement étroit — les prix d'ouvrages saisis
 * par l'artisan, les invites de l'IA et les jeux d'essai en contiennent
 * légitimement, et une garde qui crie au loup finit par être désactivée.
 */

const RACINE = join(import.meta.dirname, "..", "..");

/** Surfaces vues par un visiteur ou un artisan. */
const SURFACES = [join(RACINE, "app"), join(RACINE, "components")];

/** « 29 € HT », « 19,90 € TTC », « 34.80€HT »… */
const MONTANT_AVEC_BASE = /\d+(?:[.,]\d+)?\s*€\s*(?:HT|TTC)\b/;

function fichiersInterface(racine: string): string[] {
  const out: string[] = [];
  const explorer = (d: string) => {
    for (const e of readdirSync(d)) {
      const p = join(d, e);
      if (statSync(p).isDirectory()) {
        explorer(p);
      } else if (/\.tsx?$/.test(e) && !/\.test\.tsx?$/.test(e)) {
        out.push(p);
      }
    }
  };
  explorer(racine);
  return out;
}

/**
 * Retire commentaires de bloc et de ligne.
 *
 * Sans ça, la garde se déclencherait sur les explications qui CITENT le défaut
 * — y compris celle du fichier qu'elle protège. Un test qui interdit d'écrire
 * pourquoi on interdit quelque chose est un mauvais test.
 */
function sansCommentaires(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");
}

describe("le prix affiche vient de plan.ts, et de nulle part ailleurs", () => {
  const fautifs = SURFACES.flatMap(fichiersInterface)
    .map((f) => ({ f, code: sansCommentaires(readFileSync(f, "utf8")) }))
    .filter(({ code }) => MONTANT_AVEC_BASE.test(code))
    .map(({ f, code }) => `${f.slice(RACINE.length + 1)} → « ${code.match(MONTANT_AVEC_BASE)?.[0]} »`);

  it("aucun composant d'interface n'ecrit un prix en dur", () => {
    expect(fautifs).toEqual([]);
  });

  it("la garde inspecte reellement des fichiers", () => {
    // Une garde qui ne lit rien passe toujours. Elle ne prouverait alors que
    // sa propre existence.
    const n = SURFACES.flatMap(fichiersInterface).length;
    expect(n).toBeGreaterThan(50);
  });

  it("le motif reconnait bien la forme qu'il interdit", () => {
    // Contrôle positif : si ce motif cessait de matcher, le test ci-dessus
    // passerait au vert en n'interdisant plus rien.
    expect(MONTANT_AVEC_BASE.test('a: "affiché à 29 € HT par mois"')).toBe(true);
    expect(MONTANT_AVEC_BASE.test("le total 19,90 € TTC")).toBe(true);
    expect(MONTANT_AVEC_BASE.test("34.80€HT")).toBe(true);
  });

  it("le motif laisse passer ce qui n'est pas un prix d'offre", () => {
    // Un montant calculé (`${total} € HT`) n'a pas de chiffre littéral, et un
    // en-tete de colonne « Total HT » n'a pas de montant.
    expect(MONTANT_AVEC_BASE.test("`${total} € HT`")).toBe(false);
    expect(MONTANT_AVEC_BASE.test("Total HT")).toBe(false);
    expect(MONTANT_AVEC_BASE.test("prix_unitaire_ht: 42.5")).toBe(false);
  });
});
