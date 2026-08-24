import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PaginationListe } from "./pagination-liste";
import { paginer } from "@/lib/pagination";

/**
 * Les commandes de navigation sont la seule chose qui rende ATTEIGNABLES les
 * lignes au-delà de la fenêtre. Un lien absent, ou pointant vers la mauvaise
 * page, laisse la donnée exactement aussi inaccessible qu'avant le correctif —
 * mais avec l'apparence d'une solution.
 */

const rendu = (total: number, page: number) =>
  renderToStaticMarkup(
    <PaginationListe
      pagination={paginer({ total, page, taille: 10 })}
      chemin="/app/devis"
      nom="devis"
    />
  );

describe("PaginationListe", () => {
  it("ne rend RIEN quand tout tient sur une page", () => {
    // L'écran d'un artisan qui a douze devis ne doit pas porter une commande
    // sans objet.
    expect(rendu(7, 1)).toBe("");
    expect(rendu(0, 1)).toBe("");
  });

  it("apparaît dès qu'une seconde page existe", () => {
    const html = rendu(25, 1);
    expect(html).not.toBe("");
    expect(html).toContain("Suivants");
  });

  it("mène bien vers la page suivante, et l'annonce aux navigateurs", () => {
    const html = rendu(25, 1);
    expect(html).toContain('href="/app/devis?page=2"');
    expect(html).toContain('rel="next"');
  });

  it("sur la premiere page, aucun lien vers un precedent inexistant", () => {
    const html = rendu(25, 1);
    expect(html).not.toContain('rel="prev"');
    // Le libellé reste affiché, mais inerte et masqué aux lecteurs d'écran.
    expect(html).toContain("Précédents");
    expect(html).toContain('aria-hidden="true"');
  });

  it("sur la derniere page, aucun lien vers un suivant inexistant", () => {
    const html = rendu(25, 3);
    expect(html).not.toContain('rel="next"');
    expect(html).toContain('rel="prev"');
  });

  it("le retour a la page 1 se fait SANS parametre", () => {
    // `/app/devis?page=1` et `/app/devis` sont la même page : deux adresses
    // pour un même écran fragmentent l'historique et les favoris.
    const html = rendu(25, 2);
    expect(html).toContain('href="/app/devis"');
    expect(html).not.toContain('href="/app/devis?page=1"');
  });

  it("dit ou l'on est ET ce qui reste, pas seulement un numero", () => {
    const html = rendu(25, 2);
    expect(html).toContain("11");
    expect(html).toContain("20");
    expect(html).toContain("page 2 sur 3");
  });

  it("la derniere page annonce son intervalle reel, pas la taille de page", () => {
    const html = rendu(25, 3);
    expect(html).toContain("21");
    expect(html).toContain("25");
  });

  it("porte un reperage explicite pour les lecteurs d'ecran", () => {
    expect(rendu(25, 1)).toContain('aria-label="Pages de la liste des devis"');
  });

  it("offre des cibles tactiles confortables", () => {
    // `min-h-11` = 44 px. La vérification d'interface mesure ces cibles à
    // 375 px : une commande trop petite y échouerait.
    expect(rendu(25, 1)).toContain("min-h-11");
  });
});
