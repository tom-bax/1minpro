import { describe, it, expect } from "vitest";
import { paginer, lirePage, TAILLE_PAGE } from "./pagination";
import { FENETRE_LISTE } from "./liste-totaux";

describe("lirePage — une valeur d'URL n'est jamais digne de confiance", () => {
  it("accepte un entier positif", () => {
    expect(lirePage("1")).toBe(1);
    expect(lirePage("7")).toBe(7);
    expect(lirePage(" 12 ")).toBe(12);
  });

  it("ramene a la page 1 tout ce qui n'est pas un entier positif", () => {
    for (const brut of ["0", "-3", "abc", "", "1.5", "1e9", "٣", "NaN", "Infinity", "2; drop table"]) {
      expect(lirePage(brut)).toBe(1);
    }
    expect(lirePage(undefined)).toBe(1);
  });

  it("prend la premiere valeur quand le parametre est repete", () => {
    // `?page=3&page=9` arrive comme un tableau : on ne concatene pas, on choisit.
    expect(lirePage(["3", "9"])).toBe(3);
    expect(lirePage([])).toBe(1);
  });

  it("refuse un entier trop grand pour rester exact", () => {
    expect(lirePage("9007199254740993")).toBe(1);
  });
});

describe("paginer — bornes", () => {
  it("une liste vide compte UNE page, pas zero", () => {
    // « page 1 sur 0 » n'a pas de sens, et la borne courante deviendrait
    // incalculable.
    const p = paginer({ total: 0, page: 1, taille: 10 });
    expect(p).toMatchObject({ page: 1, pages: 1, premier: 0, dernier: 9, necessaire: false });
    expect(p.debutAffiche).toBe(0);
    expect(p.finAffiche).toBe(0);
  });

  it("une liste qui tient sur une page n'affiche aucune commande", () => {
    const p = paginer({ total: 7, page: 1, taille: 10 });
    expect(p.necessaire).toBe(false);
    expect(p.precedente).toBeNull();
    expect(p.suivante).toBeNull();
    expect([p.debutAffiche, p.finAffiche]).toEqual([1, 7]);
  });

  it("un total pile sur la taille de page tient sur une seule page", () => {
    const p = paginer({ total: 10, page: 1, taille: 10 });
    expect(p.pages).toBe(1);
    expect(p.necessaire).toBe(false);
  });

  it("une ligne de plus ouvre une seconde page", () => {
    const p = paginer({ total: 11, page: 1, taille: 10 });
    expect(p.pages).toBe(2);
    expect(p.suivante).toBe(2);
    expect(p.necessaire).toBe(true);
  });

  it("la derniere page peut etre incomplete", () => {
    const p = paginer({ total: 23, page: 3, taille: 10 });
    expect(p).toMatchObject({ page: 3, pages: 3, premier: 20, dernier: 29, suivante: null });
    expect([p.debutAffiche, p.finAffiche]).toEqual([21, 23]);
  });

  it("une page hors intervalle est ramenee a la derniere, jamais rendue vide", () => {
    // `?page=99` sur deux pages doit montrer la derniere : un ecran vide
    // laisserait croire que les donnees ont disparu.
    const p = paginer({ total: 23, page: 99, taille: 10 });
    expect(p.page).toBe(3);
    expect(p.finAffiche).toBe(23);
  });

  it("une page inferieure a 1 est ramenee a 1", () => {
    expect(paginer({ total: 23, page: 0, taille: 10 }).page).toBe(1);
    expect(paginer({ total: 23, page: -5, taille: 10 }).page).toBe(1);
  });

  it("les bornes se chainent sans trou ni recouvrement", () => {
    const taille = 10;
    const total = 35;
    const vues = new Set<number>();
    for (let page = 1; page <= paginer({ total, page: 1, taille }).pages; page++) {
      const p = paginer({ total, page, taille });
      for (let i = p.premier; i <= Math.min(p.dernier, total - 1); i++) {
        expect(vues.has(i)).toBe(false); // aucun recouvrement
        vues.add(i);
      }
    }
    expect(vues.size).toBe(total); // aucun trou
  });

  it("resiste a un total ou une taille aberrants", () => {
    expect(paginer({ total: -4, page: 1, taille: 10 }).pages).toBe(1);
    expect(paginer({ total: 1.5, page: 1, taille: 10 }).pages).toBe(1);
    expect(paginer({ total: 30, page: 1, taille: 0 }).pages).toBe(1);
    expect(paginer({ total: 30, page: 1, taille: -2 }).pages).toBe(1);
  });
});

describe("paginer — le cas qui a motive ce module", () => {
  it("les 240 devis au-dela du millier deviennent atteignables", () => {
    // Avant : la liste s'arretait a 1000 sans qu'aucune commande ne permette
    // d'aller plus loin. Le total etait juste, la donnee restait hors de portee.
    const total = 1240;
    const p1 = paginer({ total, page: 1 });
    expect(p1.pages).toBe(2);
    expect(p1.necessaire).toBe(true);
    expect(p1.suivante).toBe(2);

    const p2 = paginer({ total, page: 2 });
    expect([p2.premier, p2.dernier]).toEqual([1000, 1999]);
    expect([p2.debutAffiche, p2.finAffiche]).toEqual([1001, 1240]);
    expect(p2.precedente).toBe(1);
    expect(p2.suivante).toBeNull();
  });

  it("sous le millier, rien ne change pour personne", () => {
    // Garde-fou de non-regression : la taille de page vaut la fenetre qui
    // etait deja demandee. Un artisan a 300 devis voit la meme page qu'avant.
    expect(TAILLE_PAGE).toBe(FENETRE_LISTE);
    const p = paginer({ total: 300, page: 1 });
    expect(p.necessaire).toBe(false);
    expect(p.pages).toBe(1);
  });
});
