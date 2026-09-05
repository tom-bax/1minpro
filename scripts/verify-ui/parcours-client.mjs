import { contexteMobile, preparerPage, titre, ok, ko, info, detail } from "./navigateur.mjs";

/**
 * Parcours du CLIENT FINAL : ouvrir un devis partagé et l'accepter.
 *
 * POURQUOI CE PARCOURS. C'est le seul endroit du produit où quelqu'un
 * **s'engage** : « Confirmer & signer » vaut mention manuscrite « bon pour
 * accord ». Il n'avait jamais été exécuté de bout en bout — ni en production,
 * ni en vérification — parce qu'il demande une base peuplée et un jeton valide.
 *
 * Il se distingue du parcours `/demo` sur un point : la démo ne laisse aucune
 * trace, celui-ci **écrit**. La vérification porte donc autant sur ce que
 * l'écran affiche que sur ce que la base retient — un « merci, c'est accepté »
 * sans bascule en base serait le pire des défauts silencieux de ce dépôt.
 *
 * Le jeton vient du jeu d'essai (`seed-verification.sql`) : déterministe, et
 * sans valeur hors du socle local.
 */

/** Jeton du jeu d'essai. Le devis correspondant y est « envoyé », jamais accepté. */
const JETON = "jeton-de-verification-1";

/** Ce que le client saisit en guise de signature. */
const SIGNATURE = "Camille Vérification";

export async function parcoursClient(browser, base, lireDevis, lireTraceDecision, envoiConfigure) {
  titre("Parcours du client final — accepter un devis partagé (375px)");

  const avant = await lireDevis(JETON);
  if (!avant) {
    info("jeton du jeu d'essai absent — parcours non joué (socle à réinitialiser)");
    return 0;
  }
  if (avant.statut !== "envoye") {
    // Accepter n'est possible qu'une fois : ce n'est pas un échec, c'est un
    // parcours déjà consommé. Le dire, plutôt que d'échouer sur un faux défaut.
    info(`devis déjà « ${avant.statut} » — rejouer après « node scripts/db-local.mjs --reinitialiser »`);
    return 0;
  }

  const ctx = await contexteMobile(browser, { largeur: 375, hauteur: 667 });
  const page = await ctx.newPage();

  const erreurs = [];
  page.on("console", (m) => {
    const t = m.text();
    if (m.type() === "error" && !/Failed to load resource/.test(t) && !t.includes("/_vercel/")) {
      erreurs.push(t.slice(0, 160));
    }
  });
  page.on("pageerror", (e) => erreurs.push("pageerror: " + e.message.slice(0, 160)));

  let echecs = 0;
  const etape = async (nom, fn) => {
    try {
      await fn();
      const deborde = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      if (deborde) {
        echecs++;
        ko(`${nom} — débordement horizontal`);
        return false;
      }
      ok(nom);
      return true;
    } catch (e) {
      echecs++;
      ko(`${nom} — ${e.message.split("\n")[0].slice(0, 140)}`);
      return false;
    }
  };

  try {
    await etape("ouverture du devis partagé", async () => {
      await preparerPage(page, `${base}/devis/${JETON}`);
      // Le numéro prouve qu'on lit le bon devis, pas une page d'erreur polie :
      // « Devis momentanément indisponible » passerait tous les autres contrôles.
      const contenu = await page.locator("body").innerText();
      if (!contenu.includes(avant.numero)) {
        throw new Error(`le numéro ${avant.numero} n'apparaît pas — page d'erreur ?`);
      }
    });

    await etape("le montant TTC est lisible", async () => {
      const contenu = await page.locator("body").innerText();
      if (!/\d[\d\s  ]*,\d{2}\s*€/.test(contenu)) {
        throw new Error("aucun montant formaté à l'écran");
      }
    });

    await etape("« Accepter le devis » ouvre la signature", async () => {
      await page.getByRole("button", { name: /Accepter le devis/i }).click();
      await page.locator("#sign").waitFor({ state: "visible", timeout: 10_000 });
    });

    await etape("signer et confirmer", async () => {
      await page.locator("#sign").fill(SIGNATURE);
      await page.getByRole("button", { name: /Confirmer/i }).click();

      // On attend un signe qui NE PEUT PAS exister avant l'écriture : la
      // signature du client, rendue par le serveur.
      //
      // Deux attentes précédentes étaient déjà vraies au moment du clic, et
      // rendaient donc la main aussitôt — la base était lue avant que l'action
      // n'ait abouti, et la suite annonçait un défaut produit inexistant :
      //   • `/accept/i` dans le texte : matchait « ACCEPTER le devis » ;
      //   • disparition du bouton d'acceptation : il était déjà masqué depuis
      //     l'ouverture du champ de signature.
      // Une condition d'attente qui est vraie dans l'état initial ne prouve
      // rien — elle transforme la vérification en générateur de faux défauts.
      await page.getByText(SIGNATURE, { exact: false }).first().waitFor({ timeout: 20_000 });
    });

    // LE contrôle : l'écran dit « accepté », mais la base le retient-elle ?
    await etape("la décision est ENREGISTRÉE, pas seulement affichée", async () => {
      const apres = await lireDevis(JETON);
      if (!apres) throw new Error("devis introuvable après acceptation");
      if (apres.statut !== "accepte") {
        throw new Error(`statut « ${apres.statut} » en base alors que l'écran annonce l'acceptation`);
      }
      if (!apres.signature) throw new Error("signature non enregistrée");
      if (!apres.accepte_le) throw new Error("date d'acceptation non enregistrée");
      detail(`base : statut « ${apres.statut} », signé « ${apres.signature} »`);
    });

    // L'artisan a-t-il été prévenu — et si non, le sait-on ?
    //
    // Ce message est celui qui déclenche la facturation. Il partait « au
    // mieux », et son résultat était JETÉ : `agent_runs` enregistrait
    // `success` avec un `error_message` vide, que la notification soit partie
    // ou non. Un artisan jamais prévenu était donc indiagnostiquable.
    await etape("le sort de la notification à l'artisan est TRACÉ", async () => {
      const trace = await lireTraceDecision(JETON);
      if (!trace) throw new Error("aucune trace de la décision dans agent_runs");
      if (trace.status !== "success") {
        throw new Error(
          `la décision du client est tracée « ${trace.status} » : le registre laisse croire qu'il n'a pas répondu`
        );
      }
      if (envoiConfigure) {
        // Service configuré : la trace doit être vide (envoyé) ou nommer
        // précisément l'échec. Elle ne peut pas être vide ET fausse.
        detail(`base : ${trace.error_message ?? "notification partie, aucune trace — attendu"}`);
        return;
      }
      // Service NON configuré : l'artisan n'est PAS prévenu. Une trace vide
      // rendrait ce silence indiscernable d'un envoi réussi — c'est
      // exactement le défaut corrigé ici.
      if (!trace.error_message) {
        throw new Error(
          "aucun service d'envoi configuré, et pourtant aucune trace : l'absence de notification passerait pour un succès"
        );
      }
      detail(`base : « ${trace.error_message} »`);
    });

    await etape("le devis accepté ne peut plus être re-signé", async () => {
      // Rouvrir la page : les boutons d'action doivent avoir disparu, sinon un
      // client pourrait « accepter » deux fois, ou refuser après avoir accepté.
      await preparerPage(page, `${base}/devis/${JETON}`);
      const encore = await page.getByRole("button", { name: /Accepter le devis/i }).count();
      if (encore > 0) throw new Error("le bouton d'acceptation est encore proposé");
    });
  } finally {
    await page.close();
    await ctx.close();
  }

  if (erreurs.length > 0) {
    echecs++;
    ko(`${erreurs.length} erreur(s) console pendant le parcours`);
    erreurs.slice(0, 4).forEach(detail);
  } else if (echecs === 0) {
    info("le client peut lire, signer, et sa décision est retenue");
  }
  return echecs;
}
