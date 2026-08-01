import { titre, ok, ko, info, detail } from "./navigateur.mjs";

/**
 * Ce que rendent VRAIMENT les routes PDF quand elles refusent le document.
 *
 * POURQUOI CET AUDIT EXISTE, EN PLUS DE LA MESURE DE MISE EN PAGE. Un corps
 * `{"error":"Non authentifié"}` ne déborde pas, n'a aucun contraste insuffisant
 * et aucune cible tactile : il passe tous les autres contrôles sans une seule
 * alerte. La régression qu'on veut empêcher — revenir à du JSON dans l'onglet
 * de l'artisan — est précisément celle qu'ils ne peuvent pas voir.
 *
 * On vérifie donc le CONTENU : type HTML, titre lisible, message, et le bouton
 * qui donne une suite. Sans ça, l'audit de mise en page « validerait » une page
 * qui n'existe plus.
 */

/** Ce qu'on attend de chaque route, sans session ni jeton valide. */
const ATTENDUS = [
  {
    chemin: "/api/pdf/00000000-0000-0000-0000-000000000000",
    quoi: "PDF de devis, session absente",
    /** L'artisan a un compte : on lui propose de se reconnecter. */
    lienAttendu: true,
  },
  {
    chemin: "/api/public/devis/jeton-inexistant/pdf",
    quoi: "PDF partagé, lien invalide",
    /**
     * Destinataire = le client de l'artisan. Il n'a pas de compte : l'envoyer
     * vers l'espace pro serait une impasse, donc aucun bouton attendu.
     */
    lienAttendu: false,
  },
];

export async function auditEtatsPdf(base) {
  titre("Pages d'échec des routes PDF (contenu, pas seulement mise en page)");
  let echecs = 0;

  for (const cas of ATTENDUS) {
    try {
      const res = await fetch(base + cas.chemin);
      const type = res.headers.get("content-type") ?? "";
      const corps = await res.text();

      const problemes = [];
      if (!type.includes("text/html")) {
        // LE défaut à empêcher : un corps JSON s'enregistre ou s'affiche brut.
        problemes.push(`type de contenu « ${type || "absent"} » au lieu de HTML`);
      }
      if (!/<h1[^>]*>[^<]{5,}</.test(corps)) {
        problemes.push("aucun titre lisible");
      }
      if (!corps.includes("1minpro")) {
        problemes.push("page non identifiée comme 1minpro");
      }
      const aUnLien = /<a\s[^>]*href="\/[^"]*"/.test(corps);
      if (cas.lienAttendu && !aUnLien) {
        problemes.push("aucune suite proposée — l'artisan reste sans geste possible");
      }
      if (!cas.lienAttendu && aUnLien) {
        problemes.push("un lien vers l'espace pro est proposé au client de l'artisan");
      }

      if (problemes.length) {
        echecs++;
        ko(`${cas.quoi} — ${cas.chemin}`);
        problemes.forEach(detail);
      } else {
        const t = corps.match(/<h1[^>]*>([^<]+)</)?.[1]?.trim() ?? "";
        ok(`${cas.quoi} — « ${t} »`);
      }
    } catch (e) {
      echecs++;
      ko(`${cas.quoi} — ${cas.chemin} : ${e.message.split("\n")[0]}`);
    }
  }

  if (echecs === 0) info("aucune route PDF ne rend du JSON brut au navigateur");
  return echecs;
}
