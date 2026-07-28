import { PDF_SIRET_MISSING_ERROR } from "@/lib/devis/pdf-readiness";

/**
 * Réponse d'une route PDF qui ne peut pas générer le document.
 *
 * POURQUOI PAS DU JSON. Ces routes sont atteintes par un lien du navigateur, pas
 * par `fetch`. Un `Response.json({ error })` était donc **enregistré tel quel** :
 * l'artisan cliquait sur « PDF » et récupérait dans ses téléchargements un
 * fichier contenant `{"error":"SIRET manquant…"}`. Du jargon d'API, sans aucune
 * action possible — et sur le chemin « envoyer un devis », c'est-à-dire pour
 * tout artisan fraîchement inscrit (le SIRET ne fait pas partie des trois
 * étapes de mise en route).
 *
 * Une page HTML, elle, s'affiche : l'artisan lit ce qui manque et clique pour
 * aller le compléter. Le lien appelant ne porte donc plus `download` — le
 * téléchargement reste déclenché par l'en-tête `Content-Disposition` en cas de
 * succès, et l'échec redevient lisible.
 */
export function pdfBlockedResponse(options?: {
  titre?: string;
  message?: string;
  /**
   * Bouton d'action. `null` sur les pages destinées au CLIENT de l'artisan :
   * il n'a pas de compte, l'envoyer vers `/app/profil` serait une impasse.
   */
  lien?: { href: string; label: string } | null;
}): Response {
  const titre = options?.titre ?? "Il manque ton SIRET";
  const message = options?.message ?? PDF_SIRET_MISSING_ERROR;
  const lien =
    options?.lien === undefined
      ? { href: "/app/profil", label: "Compléter mon entreprise" }
      : options.lien;

  const html = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(titre)} — 1minpro</title>
<style>
  :root { color-scheme: light; }
  /* Sans ça, width:100% + padding déborde de 10 px sur un écran de 375 :
     cette page est autonome, elle n'hérite d'aucune remise à zéro. */
  *, *::before, *::after { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100vh; display: grid; place-items: center;
    padding: 1.5rem; background: #f4f1ea; color: #172b3d;
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  }
  main {
    max-width: 32rem; width: 100%; background: #fffefb; padding: 2rem;
    border: 1px solid #d4d1c8; border-radius: 0.75rem;
    box-shadow: 0 12px 35px rgba(23, 43, 61, 0.06);
  }
  h1 { margin: 0 0 0.75rem; font-size: 1.35rem; line-height: 1.25; }
  p { margin: 0 0 1.5rem; font-size: 0.95rem; line-height: 1.6; color: #5c6b78; }
  a {
    display: inline-flex; align-items: center; min-height: 2.75rem;
    padding: 0 1.3rem; border-radius: 0.55rem; border: 1px solid #8f3f23;
    background: #b9562f; color: #fff; font-weight: 700; text-decoration: none;
  }
  a:hover { background: #a54827; }
</style>
</head>
<body>
  <main>
    <h1>${escapeHtml(titre)}</h1>
    <p>${escapeHtml(message)}</p>
    ${lien ? `<a href="${escapeHtml(lien.href)}">${escapeHtml(lien.label)}</a>` : ""}
  </main>
</body>
</html>`;

  return new Response(html, {
    status: 422,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
