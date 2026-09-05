import { contexteMobile } from "./navigateur.mjs";

/**
 * Ouvre une VRAIE session artisan dans le navigateur, et rend son `storageState`.
 *
 * POURQUOI CE MODULE EXISTE. Les écrans `/app/**` — ceux où l'artisan passe
 * réellement sa journée — n'ont JAMAIS été mesurés dans un navigateur. Ils sont
 * derrière une session, et la suite n'en avait pas. Tous les défauts d'interface
 * corrigés dans ce dépôt ont été trouvés en mesurant : ces écrans-là échappaient
 * donc au seul procédé qui a jamais rien trouvé ici.
 *
 * On ne simule pas la session (cookie forgé, jeton injecté) : on remplit le
 * formulaire de connexion et on clique, comme l'artisan. Une session simulée
 * validerait un chemin que personne n'emprunte, et raterait précisément ce qui
 * casse à la connexion.
 *
 * Le compte est celui du socle local (`supabase/seed-verification.sql`). Ses
 * identifiants n'ouvrent qu'une base jetable dont les clés sont déjà les clés
 * de démo publiques de Supabase.
 */

export const COMPTE_VERIFICATION = {
  courriel: "verification@1minpro.test",
  motDePasse: "verification-locale-1minpro",
};

/** Le socle local est-il celui que sert l'application mesurée ? */
export function socleLocalConfigure(url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "") {
  // L'URL à juger est celle que verra l'APPLICATION mesurée, pas celle du shell
  // qui lance la suite : les deux ont divergé, et la suite concluait « pas de
  // socle » alors que le socle tournait.
  return url.includes("127.0.0.1:54621") || url.includes("localhost:54621");
}

/**
 * @returns {Promise<object>} storageState réutilisable par `newContext`
 * @throws  si la connexion n'aboutit pas — jamais de session muette
 */
export async function ouvrirSession(browser, base) {
  const ctx = await contexteMobile(browser, { largeur: 390, hauteur: 844 });
  const page = await ctx.newPage();
  const erreursConsole = [];
  page.on("console", (m) => {
    if (m.type() === "error") erreursConsole.push(m.text());
  });

  try {
    await page.goto(base + "/login", { waitUntil: "networkidle", timeout: 60_000 });

    // `/login` propose deux formulaires (mot de passe / lien magique), rendus
    // l'un OU l'autre. On cible le formulaire qui porte le champ mot de passe :
    // un selecteur global sur le champ email deviendrait ambigu le jour ou les
    // deux coexisteraient, et la connexion echouerait sans raison visible.
    const formulaire = page.locator("form").filter({ has: page.locator("#password") });
    await formulaire.locator("#email").fill(COMPTE_VERIFICATION.courriel);
    await formulaire.locator("#password").fill(COMPTE_VERIFICATION.motDePasse);
    await formulaire.locator('button[type="submit"]').click();

    // On attend l'arrivée SUR l'espace authentifié, pas la simple disparition
    // du formulaire : une redirection ratée laisserait une session vide et
    // toutes les mesures suivantes porteraient sur des écrans de connexion.
    await page.waitForURL((u) => u.pathname.startsWith("/app"), { timeout: 45_000 });

    const etat = await ctx.storageState();
    const aUnJeton = JSON.stringify(etat).includes("auth-token");
    if (!aUnJeton) {
      throw new Error("session ouverte sans jeton d'authentification : rien à rejouer");
    }
    return etat;
  } catch (e) {
    const url = page.url();
    const visible = await page
      .locator("body")
      .innerText()
      .catch(() => "");
    // Deux causes très différentes, et le remède ne peut pas être le même.
    // Renvoyer vers le socle quand c'est le SERVEUR qui est tombé fait
    // réinitialiser une base parfaitement saine, et chercher longtemps du
    // mauvais côté — au prix d'un build par tentative.
    const serveurMort = /ERR_CONNECTION_REFUSED|ECONNREFUSED|ERR_EMPTY_RESPONSE/i.test(
      `${e.message} ${visible}`
    );
    const remede = serveurMort
      ? "      Le serveur de vérification ne répond plus (arrêté, ou jamais démarré)."
      : "      Le socle local est-il posé ? -> node scripts/db-local.mjs --reinitialiser";
    throw new Error(
      `connexion impossible (${e.message.split("\n")[0]})\n` +
        `      URL atteinte : ${url}\n` +
        `      Écran : ${visible.replace(/\s+/g, " ").slice(0, 200)}\n` +
        (erreursConsole.length ? `      Console : ${erreursConsole[0].slice(0, 200)}\n` : "") +
        remede
    );
  } finally {
    await page.close();
    await ctx.close();
  }
}
