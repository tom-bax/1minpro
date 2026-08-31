import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join, sep } from "node:path";

/**
 * Garde-fou structurel — il lit la SOURCE des écrans, pas leur comportement.
 *
 * POURQUOI. `/app/devis` et `/app/factures` affichaient `lignes.length` comme
 * total. L'API Supabase plafonne toute requête à 1000 lignes **sans le
 * signaler** : le total était donc faux dès le 1001ᵉ enregistrement — un chiffre
 * plausible, jamais une erreur. Le code compilait, tous les tests passaient, et
 * l'écran mentait.
 *
 * Aucun test de comportement ne peut attraper ça sans une base de plus de mille
 * lignes. Ce test relit donc le code, comme le font déjà `require-user.test.ts`,
 * `messages-artisan.test.ts`, `pdf-routes.test.ts` et `config.test.ts`.
 *
 * Les détecteurs sont éprouvés sur des sources fautives SYNTHÉTIQUES avant
 * d'être appliqués aux vraies : un détecteur qui ne sait pas dire non ne prouve
 * rien quand il dit oui. Et le recensement est vérifié non vide — un audit qui
 * n'inspecte aucun fichier rend un vert qui ne veut rien dire.
 */

const RACINE = join(process.cwd(), "src", "app", "(app)");

function pagesApp(dossier: string = RACINE, acc: string[] = []): string[] {
  for (const e of readdirSync(dossier, { withFileTypes: true })) {
    const chemin = join(dossier, e.name);
    if (e.isDirectory()) pagesApp(chemin, acc);
    else if (e.name === "page.tsx") acc.push(chemin);
  }
  return acc;
}

/** Découpe une source en chaînes d'appel Supabase, de `.from(` au `;` final. */
export function chainesSupabase(source: string): string[] {
  const chaines: string[] = [];
  const re = /\.from\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) !== null) {
    const fin = source.indexOf(";", m.index);
    chaines.push(source.slice(m.index, fin === -1 ? source.length : fin));
  }
  return chaines;
}

/** Une chaîne qui ORDONNE ramène une liste ; une chaîne `single` ramène une ligne. */
function estLectureDeListe(chaine: string): boolean {
  return /\.order\(/.test(chaine) && !/\.(maybeSingle|single)\(/.test(chaine);
}

/** Fenêtre explicitement demandée — `.range(...)` ou `.limit(...)`. */
function borneExplicitement(chaine: string): boolean {
  return /\.range\(/.test(chaine) || /\.limit\(/.test(chaine);
}

/** `${x?.length ?? 0} …` dans un libellé : un total dérivé d'une fenêtre. */
function afficheUneLongueur(source: string): boolean {
  return /\$\{[^}]*\?\.length\s*\?\?\s*0[^}]*\}/.test(source);
}

describe("detecteurs — controle positif sur des sources fautives", () => {
  it("repere une lecture de liste sans fenetre explicite", () => {
    const fautif = `
      const { data } = await supabase.from("devis")
        .select("id").eq("artisan_id", user.id)
        .order("created_at", { ascending: false });
    `;
    const chaines = chainesSupabase(fautif);
    expect(chaines).toHaveLength(1);
    expect(estLectureDeListe(chaines[0])).toBe(true);
    expect(borneExplicitement(chaines[0])).toBe(false);
  });

  it("accepte une fenetre demandee, par .range comme par .limit", () => {
    for (const borne of [".range(0, 999)", ".limit(50)"]) {
      const sain = `supabase.from("devis").select("id").order("id").${borne.slice(1)};`;
      expect(borneExplicitement(chainesSupabase(sain)[0])).toBe(true);
    }
  });

  it("ne reclame pas de fenetre a une lecture d'UNE ligne", () => {
    const sain = `supabase.from("profiles").select("id").eq("id", user.id).maybeSingle();`;
    expect(estLectureDeListe(chainesSupabase(sain)[0])).toBe(false);
  });

  it("repere LE defaut corrige : un total derive d'une longueur", () => {
    expect(afficheUneLongueur('`${devisList?.length ?? 0} devis au total`')).toBe(true);
    expect(afficheUneLongueur('`${factures?.length ?? 0} facture${(factures?.length ?? 0) > 1 ? "s" : ""}`')).toBe(true);
    expect(afficheUneLongueur("`${resume.libelle} · retrouve chaque chantier`")).toBe(false);
  });
});

describe("ecrans (app) — aucun total plafonne en silence", () => {
  const pages = pagesApp();

  it("le recensement inspecte bien des fichiers", () => {
    // Sans cette assertion, un chemin cassé rendrait tous les tests suivants
    // verts en n'inspectant rien. C'est la panne la plus discrète d'un audit.
    expect(pages.length).toBeGreaterThanOrEqual(8);
  });

  it.each(pages.map((p) => [p.replace(process.cwd(), "").split(sep).join("/"), p]))(
    "%s borne explicitement chacune de ses lectures de liste",
    (_nom, chemin) => {
      const source = readFileSync(chemin, "utf8");
      const nonBornees = chainesSupabase(source)
        .filter(estLectureDeListe)
        .filter((c) => !borneExplicitement(c));
      expect(nonBornees).toEqual([]);
    }
  );

  it.each(pages.map((p) => [p.replace(process.cwd(), "").split(sep).join("/"), p]))(
    "%s n'affiche aucun total derive d'une longueur de fenetre",
    (_nom, chemin) => {
      expect(afficheUneLongueur(readFileSync(chemin, "utf8"))).toBe(false);
    }
  );

  it.each([
    ["devis", join(RACINE, "app", "devis", "page.tsx")],
    ["factures", join(RACINE, "app", "factures", "page.tsx")],
  ])("l'ecran %s tire son total d'un comptage exact, pas de ses lignes", (_nom, chemin) => {
    const source = readFileSync(chemin, "utf8");
    expect(source).toContain('count: "exact"');
    expect(source).toContain("resumerListe");
  });
});
