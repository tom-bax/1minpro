import { describe, expect, it } from "vitest";
import { pdfBlockedResponse } from "./pdf-blocked-page";
import { PDF_SIRET_MISSING_ERROR } from "./pdf-readiness";

async function body(r: Response): Promise<string> {
  return await r.text();
}

describe("réponse d'une route PDF bloquée", () => {
  // LE défaut corrigé : ces routes sont suivies par le NAVIGATEUR, pas par
  // fetch. Un corps JSON finissait enregistré tel quel dans les téléchargements
  // de l'artisan — « {"error":"SIRET manquant…"} » comme fichier.
  it("répond une page lisible, jamais du JSON", async () => {
    const r = pdfBlockedResponse();

    expect(r.headers.get("Content-Type")).toContain("text/html");
    const html = await body(r);
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(() => JSON.parse(html)).toThrow();
  });

  it("dit ce qui manque et donne le geste suivant", async () => {
    const html = await body(pdfBlockedResponse());

    expect(html).toContain("Il manque ton SIRET");
    expect(html).toContain(PDF_SIRET_MISSING_ERROR);
    expect(html).toContain('href="/app/profil"');
    expect(html).toContain("Compléter mon entreprise");
  });

  it("reste lisible sur un téléphone", async () => {
    const html = await body(pdfBlockedResponse());
    expect(html).toContain('name="viewport"');
    expect(html).toContain("width=device-width");
  });

  it("conserve un statut d'échec et ne se met pas en cache", async () => {
    const r = pdfBlockedResponse();
    expect(r.status).toBe(422);
    expect(r.headers.get("Cache-Control")).toContain("no-store");
  });

  // Le client de l'artisan n'a pas de compte : l'envoyer vers /app/profil
  // serait une impasse. La page destinée au client n'a donc pas de bouton.
  it("n'offre pas de bouton vers l'espace artisan quand le lien est retiré", async () => {
    const html = await body(
      pdfBlockedResponse({
        titre: "Devis momentanément indisponible",
        message: "Contactez votre artisan.",
        lien: null,
      })
    );

    expect(html).toContain("Devis momentanément indisponible");
    expect(html).not.toContain("/app/profil");
    expect(html).not.toContain("<a href");
  });

  it("échappe le contenu injecté dans la page", async () => {
    const html = await body(
      pdfBlockedResponse({ titre: '<script>alert("x")</script>', message: "a & b" })
    );

    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("a &amp; b");
  });
});
