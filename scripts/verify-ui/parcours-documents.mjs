import { titre, ok, ko, info, detail } from "./navigateur.mjs";

/**
 * Les deux documents sortent-ils VRAIMENT ? Devis PDF et facture PDF.
 *
 * POURQUOI CE MODULE EXISTE — ET POURQUOI IL AURAIT DÛ EXISTER AVANT.
 *
 * `/api/factures/[id]/pdf` demandait `profiles.tva_intra`, une colonne qui
 * n'avait jamais été créée. PostgREST répondait en erreur, la route rendait
 * « Tes informations n'ont pas pu être chargées », et AUCUNE facture n'a jamais
 * pu être imprimée — un document légal, depuis l'origine du produit.
 *
 * La suite de vérification comptait pourtant déjà un audit des routes PDF
 * (`audit-etats-pdf.mjs`). Mais il ne mesurait que les pages d'ÉCHEC : pas de
 * JSON brut, un titre lisible, un bouton pour continuer. Toutes ces conditions
 * étaient remplies. La panne passait les contrôles parce qu'elle échouait
 * proprement.
 *
 * Une page d'échec bien faite n'est une bonne nouvelle que si le chemin nominal
 * fonctionne. Ce module mesure donc le succès : 200, `application/pdf`, et des
 * octets qui commencent par `%PDF`. Un HTML rassurant renvoyé en 200 est
 * dénoncé nommément, parce que c'est exactement la forme qu'avait le défaut.
 */

/** En dessous, ce n'est pas un document : c'est un gabarit vide. */
const TAILLE_PLANCHER = 1000;

export function juger(statut, type, corps) {
  const problemes = [];
  const debut = corps.subarray(0, 5).toString("latin1");

  if (statut !== 200) problemes.push(`statut ${statut} au lieu de 200`);
  if (!type.includes("application/pdf")) {
    // LE défaut à empêcher. Un `text/html` en 200 est le plus discret de tous :
    // rien ne plante, l'artisan lit une phrase rassurante, et repart sans son
    // document. On extrait le message affiché pour que l'échec soit lisible.
    // `<style>` et `<script>` d'abord : retirer seulement les BALISES laisse le
    // CSS dans le message, et l'échec devient illisible — or cette ligne
    // n'existe que pour être lue.
    const texte = corps
      .toString("utf8")
      .replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    problemes.push(`type « ${type || "absent"} » au lieu de application/pdf`);
    if (texte) problemes.push(`écran rendu à la place : « ${texte.slice(0, 160)} »`);
  }
  if (debut !== "%PDF-") problemes.push(`en-tête « ${debut} » au lieu de « %PDF- »`);
  if (corps.length < TAILLE_PLANCHER) {
    problemes.push(`${corps.length} octets — trop peu pour un document imprimable`);
  }

  return { problemes, taille: corps.length };
}

/**
 * @param {import("playwright-core").Browser} browser
 * @param {string} base
 * @param {object} session storageState d'une vraie session artisan
 * @param {() => Promise<{id: string, numero: string} | null>} lireUneFacture
 */
export async function parcoursDocuments(browser, base, session, lireUneFacture) {
  titre("Documents réellement produits (devis PDF, facture PDF)");
  let echecs = 0;

  const facture = await lireUneFacture();
  const cibles = [
    {
      quoi: "PDF de devis (artisan)",
      // Devis déterministe du socle, au statut « accepté » (seed i = 2).
      chemin: "/api/pdf/33333333-3333-4333-8333-000000000002",
    },
    {
      // Le MÊME devis, vu par le client de l'artisan. C'est le document qui
      // sort de l'entreprise : celui qu'on ne peut pas se permettre de rater.
      // Jeton du seed i = 2 ; on évite `-1`, que le parcours client consomme.
      quoi: "PDF de devis partagé (client)",
      chemin: "/api/public/devis/jeton-de-verification-2/pdf",
    },
  ];
  if (facture) {
    cibles.push({ quoi: `PDF de facture ${facture.numero}`, chemin: `/api/factures/${facture.id}/pdf` });
  } else {
    // Ne jamais taire un contrôle absent : c'est ainsi qu'un contrôle sauté
    // finit par se lire comme un contrôle qui passe.
    echecs++;
    ko("aucune facture dans le socle — le PDF de facture reste NON mesuré");
    detail("node scripts/db-local.mjs --reinitialiser");
  }

  // `context.request` rejoue les cookies de la session : c'est la requête que
  // fait le navigateur de l'artisan quand il clique, pas une requête forgée.
  const ctx = await browser.newContext({ storageState: session });
  try {
    for (const cible of cibles) {
      try {
        const res = await ctx.request.get(base + cible.chemin, { timeout: 60_000 });
        const corps = await res.body();
        const { problemes, taille } = juger(res.status(), res.headers()["content-type"] ?? "", corps);
        if (problemes.length) {
          echecs++;
          ko(`${cible.quoi} — ${cible.chemin}`);
          problemes.forEach(detail);
        } else {
          ok(`${cible.quoi} — 200 application/pdf, ${Math.round(taille / 1024)} ko, en-tête %PDF`);
        }
      } catch (e) {
        echecs++;
        ko(`${cible.quoi} — ${cible.chemin} : ${e.message.split("\n")[0]}`);
      }
    }
  } finally {
    await ctx.close();
  }

  if (echecs === 0) {
    info("devis, copie client et facture : les trois documents sortent réellement");
  }
  return echecs;
}
