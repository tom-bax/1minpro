import { describe, it, expect } from "vitest";
import { juger } from "./parcours-documents.mjs";

/**
 * Le juge d'un contrôle doit lui-même être vérifié.
 *
 * Un contrôle qui ne peut pas échouer ne mesure rien. Le défaut qui a motivé ce
 * module — une facture impossible à imprimer pendant des mois — a survécu
 * précisément parce que les contrôles voisins ne savaient pas le voir. On teste
 * donc que celui-ci le voit, dans la forme EXACTE qu'avait la panne.
 */

/** Réponse conforme : de vrais octets de PDF, au-delà du plancher. */
const PDF_VALIDE = Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.alloc(4096, 0x20)]);

/** La panne réelle : 200, mais une page HTML rassurante à la place du document. */
const PAGE_RASSURANTE = Buffer.from(
  "<html><body><h1>Tes informations n'ont pas pu être chargées</h1>" +
    "<p>Réessaie dans un instant.</p></body></html>",
  "utf8"
);

describe("juger la réponse d'une route PDF", () => {
  it("accepte un vrai PDF", () => {
    const { problemes, taille } = juger(200, "application/pdf", PDF_VALIDE);
    expect(problemes).toEqual([]);
    expect(taille).toBe(PDF_VALIDE.length);
  });

  it("refuse la page HTML rassurante servie en 200 — le défaut réel", () => {
    const { problemes } = juger(200, "text/html; charset=utf-8", PAGE_RASSURANTE);
    expect(problemes.length).toBeGreaterThan(0);
    // L'échec doit RÉPÉTER le message vu par l'artisan : sans lui, on lit
    // « type incorrect » et on cherche du côté des en-têtes pendant une heure.
    expect(problemes.join(" ")).toContain("Tes informations n'ont pas pu être chargées");
  });

  it("écarte le CSS de la page d'erreur pour garder le message lisible", () => {
    // Mesuré : la vraie page embarque sa feuille de style en ligne. Sans
    // traitement, l'échec affichait « … 1minpro :root { color-scheme: light; } »
    // et le message utile était poussé hors des 160 caractères montrés.
    const avecStyle = Buffer.from(
      "<html><head><style>:root { color-scheme: light; } .a { width: 100%; }</style></head>" +
        "<body><h1>Tes informations n'ont pas pu être chargées</h1></body></html>",
      "utf8"
    );
    const { problemes } = juger(422, "text/html; charset=utf-8", avecStyle);
    const rendu = problemes.join(" ");
    expect(rendu).toContain("Tes informations n'ont pas pu être chargées");
    expect(rendu).not.toContain("color-scheme");
  });

  it("refuse un corps vide, même annoncé en application/pdf", () => {
    const { problemes } = juger(200, "application/pdf", Buffer.alloc(0));
    expect(problemes.join(" ")).toContain("%PDF-");
    expect(problemes.join(" ")).toContain("0 octets");
  });

  it("refuse un gabarit trop léger pour être un document", () => {
    const maigre = Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.alloc(50, 0x20)]);
    const { problemes } = juger(200, "application/pdf", maigre);
    expect(problemes.join(" ")).toContain("trop peu");
  });

  it("refuse un statut non-200 même avec des octets de PDF", () => {
    const { problemes } = juger(422, "application/pdf", PDF_VALIDE);
    expect(problemes.join(" ")).toContain("statut 422");
  });

  it("nomme le type manquant plutôt que de rester muet", () => {
    const { problemes } = juger(200, "", PDF_VALIDE);
    expect(problemes.join(" ")).toContain("absent");
  });
});
