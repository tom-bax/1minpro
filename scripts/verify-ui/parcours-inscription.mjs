import { titre, ok, ko, info, detail, contexteMobile } from "./navigateur.mjs";

/**
 * Parcours du NOUVEL ARTISAN : créer son compte. Le tout premier geste.
 *
 * POURQUOI CE PARCOURS. Si l'inscription est cassée, personne ne commence — et
 * ça s'est déjà produit ici : le blocage « login KO depuis le début » tenait à
 * trois bugs cumulés, dont une redirection de signup. La connexion, elle, est
 * exercée pour de vrai à chaque exécution (`session-artisan.mjs`) ; l'inscription
 * ne l'était par rien.
 *
 * CE QU'ON VÉRIFIE VRAIMENT — et ce n'est pas l'écran. Arriver sur `/app` ne
 * prouve qu'une chose : une session est ouverte. Le point critique est le
 * DÉCLENCHEUR SQL `on_auth_user_created`, qui crée la ligne `profiles`.
 * Sans elle, l'artisan a un compte et rien derrière : pas de SIRET, pas de
 * catalogue, pas de PDF possible — et chaque écran lui explique poliment que
 * ses informations n'ont pas pu être chargées. Exactement la panne discrète
 * que ce dépôt passe son temps à débusquer.
 *
 * On vérifie aussi que `email_pro` est PRÉ-REMPLI avec l'adresse du compte :
 * c'est de ce champ que dépendent toutes les notifications de l'artisan, à
 * commencer par « votre client a accepté » — celle qui déclenche la facturation.
 */

/** Mot de passe jetable, sur une base jetable. Aucune valeur hors du socle local. */
const MOT_DE_PASSE = "verification-inscription-1minpro";

export async function parcoursInscription(browser, base, lireProfil, supprimerCompte) {
  titre("Parcours du nouvel artisan — créer son compte (375px)");

  // Adresse unique : le parcours doit pouvoir se rejouer, et Supabase refuse
  // une inscription sur une adresse déjà prise.
  const courriel = `inscription-${Date.now()}@1minpro.test`;

  const ctx = await contexteMobile(browser, { largeur: 375, hauteur: 812 });
  const page = await ctx.newPage();
  const erreursConsole = [];
  page.on("console", (m) => {
    if (m.type() === "error") erreursConsole.push(m.text());
  });

  let echecs = 0;
  try {
    await page.goto(`${base}/signup`, { waitUntil: "domcontentloaded", timeout: 60_000 });

    // La page propose deux formulaires (mot de passe / lien magique) : on cible
    // celui qui porte la confirmation, sinon `#email` deviendrait ambigu.
    const formulaire = page.locator("form").filter({ has: page.locator("#confirm") });
    await formulaire.locator("#email").fill(courriel);
    await formulaire.locator("#password").fill(MOT_DE_PASSE);
    await formulaire.locator("#confirm").fill(MOT_DE_PASSE);
    await formulaire.locator('button[type="submit"]').click();

    // L'arrivée sur l'espace authentifié est décidée par le composant APRÈS
    // que Supabase a ouvert la session. C'est le seul signal qui prouve que le
    // compte existe ET qu'on est connecté avec.
    await page.waitForURL((u) => u.pathname.startsWith("/app"), { timeout: 45_000 });
    ok("le compte est créé et la session s'ouvre — arrivée sur /app");

    // LE contrôle. Un compte sans profil, c'est un artisan qui lira « tes
    // informations n'ont pas pu être chargées » sur chaque écran, sans que
    // rien ne plante.
    const profil = await attendre(() => lireProfil(courriel), 30_000);
    if (!profil) {
      throw new Error(
        "compte créé SANS ligne profiles — le déclencheur on_auth_user_created n'a pas joué"
      );
    }
    ok("la ligne profiles existe — le déclencheur a joué");

    if (profil.email_pro !== courriel) {
      throw new Error(
        `email_pro vaut « ${profil.email_pro ?? "(vide)"} » au lieu de l'adresse du compte : ` +
          "aucune notification n'atteindrait cet artisan"
      );
    }
    ok("email_pro est pré-rempli — l'artisan sera notifiable");
  } catch (e) {
    echecs++;
    ko(`inscription : ${e.message.split("\n")[0]}`);
    detail(`URL atteinte : ${page.url()}`);
    const visible = await page
      .locator("body")
      .innerText()
      .catch(() => "");
    if (visible) detail(`écran : ${visible.replace(/\s+/g, " ").slice(0, 200)}`);
    if (erreursConsole.length) detail(`console : ${erreursConsole[0].slice(0, 200)}`);
  } finally {
    await page.close();
    await ctx.close();
    // Le parcours crée un COMPTE : sans nettoyage, le socle accumule des
    // artisans fantômes à chaque exécution, et les écrans de vérification
    // finissent par mesurer une base qui ne ressemble à rien.
    const nettoye = await supprimerCompte(courriel);
    if (!nettoye) info(`compte « ${courriel} » laissé en base — nettoyage impossible`);
  }

  if (echecs === 0) info("un artisan peut s'inscrire, et il a bien un profil derrière son compte");
  return echecs;
}

/** Rejoue `lire` jusqu'à ce qu'il rende quelque chose, ou abandonne. */
async function attendre(lire, delaiMs) {
  const fin = Date.now() + delaiMs;
  while (Date.now() < fin) {
    const v = await lire();
    if (v) return v;
    await new Promise((r) => setTimeout(r, 500));
  }
  return null;
}
