import { titre, ok, ko, info, detail, contexteMobile } from "./navigateur.mjs";

/**
 * Parcours du WEDGE : le devis reprend-il les prix DE L'ARTISAN ?
 *
 * POURQUOI C'EST LE SEUL PARCOURS QUI COMPTE VRAIMENT. Tout le reste du
 * produit — l'inscription, le catalogue, le PDF, la facture — n'a de valeur
 * que si cette promesse-là tient : « ton devis, à TES prix ». Un devis chiffré
 * au prix de marché est **impossible à distinguer** d'un devis calibré ; c'est
 * la seule panne du produit que l'artisan ne peut pas voir tout seul, et il
 * l'enverrait à son client.
 *
 * CE QU'ON N'ASSERTE PAS. Ni la qualité de la rédaction, ni le nombre de
 * lignes, ni les quantités : la sortie d'un modèle varie, et un contrôle qui
 * dépend de sa formulation serait rouge une fois sur deux sans rien prouver.
 *
 * CE QU'ON ASSERTE. Un prix INVENTÉ pour l'occasion, posé au catalogue, doit
 * ressortir **tel quel** dans le devis. C'est mécanique, c'est déterministe, et
 * c'est exactement ce que Tom vend. On le vérifie deux fois : à l'écran
 * d'aperçu (ce que l'artisan voit avant d'accepter) puis EN BASE après
 * enregistrement (ce qui partira chez le client).
 *
 * CE PARCOURS COÛTE DE L'ARGENT — un appel à l'API Anthropic, ≈ 0,04 $. Il
 * n'est joué que sur `--avec-ia`. La décision vit dans `chiffrage-ia.mjs`,
 * pure et testée.
 */

/**
 * Prix repère : trois décimales impossibles à obtenir par hasard.
 *
 * 47,50 € aurait pu sortir d'une estimation générique ; 63,17 € non. Si ce
 * nombre apparaît dans le devis, il ne peut venir que du catalogue.
 */
const PRIX_REPERE = 63.17;
const NOM_PRESTATION = "Cloison test 72/48 BA13 repère vérification";

/** Ce que l'artisan dicterait. On nomme la prestation pour que l'IA la retrouve. */
const DESCRIPTION =
  "Pose de 25 m2 de cloison test 72/48 BA13 dans un appartement, " +
  "bandes et enduit, ponçage prêt à peindre. Utilise mes prix du catalogue.";

export async function parcoursChiffrage(browser, base, session, socle) {
  titre("Parcours du wedge — le devis reprend-il TES prix ? (375px, appel IA réel)");

  // Le prix repère est posé directement en base : ce parcours mesure le
  // CHIFFRAGE, pas la saisie du catalogue — laquelle a déjà son parcours.
  const prestation = await socle.creerPrestation({
    nom: NOM_PRESTATION,
    unite: "m2",
    prix_mo_unitaire_ht: PRIX_REPERE,
  });
  if (!prestation) {
    ko("impossible de poser le prix repère au catalogue — rien à mesurer");
    return 1;
  }

  const ctx = await contexteMobile(browser, { largeur: 375, hauteur: 812 }, { storageState: session });
  const page = await ctx.newPage();
  const erreursConsole = [];
  page.on("console", (m) => {
    if (m.type() === "error") erreursConsole.push(m.text());
  });

  let echecs = 0;
  let devisId = null;
  try {
    await page.goto(`${base}/app/devis/nouveau`, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await page.locator("#description").fill(DESCRIPTION);
    await page.getByRole("button", { name: /générer le devis/i }).click();
    ok("la génération est lancée");

    // La génération est plafonnée à 50 s côté serveur, la fonction à 60 s.
    //
    // On n'attend PAS seulement l'aperçu : quand la génération échoue, le
    // produit reste sur le formulaire et affiche un message. N'attendre que le
    // succès rendait « Timeout 120000ms exceeded » — un verdict qui ne dit rien
    // de la cause, alors que l'artisan, lui, avait la réponse sous les yeux.
    // Constaté avec une clé refusée par l'API.
    const sauvegarder = page.getByRole("button", { name: /sauvegarder/i });
    const messageErreur = page.locator("[data-sonner-toast][data-type='error']").first();
    const issue = await attendrePremier(
      { apercu: sauvegarder, erreur: messageErreur },
      120_000
    );
    if (issue === "erreur") {
      const dit = (await messageErreur.innerText().catch(() => "")).replace(/\s+/g, " ").trim();
      throw new Error(`la génération a échoué — le produit dit : « ${dit || "(message illisible)"} »`);
    }
    if (issue === null) {
      throw new Error("ni aperçu ni message d'erreur après 120 s — la génération n'a rien rendu");
    }
    ok("le devis est proposé à l'artisan");

    // LE contrôle, première fois : ce que l'artisan a sous les yeux.
    const ecran = await page.locator("body").innerText();
    if (!contientPrix(ecran, PRIX_REPERE)) {
      throw new Error(
        `le prix repère ${fr(PRIX_REPERE)} du catalogue n'apparaît PAS dans le devis proposé — ` +
          "le chiffrage n'a pas repris les prix de l'artisan"
      );
    }
    ok(`le prix du catalogue est repris à l'écran — ${fr(PRIX_REPERE)} €`);

    await sauvegarder.click();
    // `saveDevis` redirige vers la fiche : c'est le signal produit par le
    // serveur, et il donne l'identifiant du devis écrit.
    await page.waitForURL(/\/app\/devis\/[0-9a-f-]{36}$/, { timeout: 60_000 });
    devisId = page.url().split("/").pop();
    ok("le devis est enregistré");

    // LE contrôle, seconde fois : ce qui partira chez le client.
    const enregistre = await socle.lireDevis(devisId);
    if (!enregistre) throw new Error("devis introuvable en base après enregistrement");
    const lignes = enregistre.contenu?.lignes ?? [];
    const reprise = lignes.find((l) => Math.abs(Number(l.prix_unitaire_ht) - PRIX_REPERE) < 0.005);
    if (!reprise) {
      const vus = lignes.map((l) => fr(Number(l.prix_unitaire_ht))).join(", ") || "aucune ligne";
      throw new Error(
        `aucune ligne au prix ${fr(PRIX_REPERE)} en base — prix trouvés : ${vus}`
      );
    }
    ok(`le prix du catalogue est EN BASE — « ${reprise.description} » à ${fr(PRIX_REPERE)} €`);
    info("le wedge tient : le devis est chiffré sur les prix de l'artisan, pas sur le marché");
  } catch (e) {
    echecs++;
    ko(`chiffrage : ${e.message.split("\n")[0]}`);
    detail(`URL atteinte : ${page.url()}`);
    const visible = await page
      .locator("body")
      .innerText()
      .catch(() => "");
    if (visible) detail(`écran : ${visible.replace(/\s+/g, " ").slice(0, 240)}`);
    if (erreursConsole.length) detail(`console : ${erreursConsole[0].slice(0, 200)}`);
  } finally {
    await page.close();
    await ctx.close();
    // Le parcours écrit un devis ET une prestation : sans nettoyage, chaque
    // exécution laisse un chantier fictif dans les listes de l'artisan.
    if (devisId && !(await socle.supprimerDevis(devisId))) {
      info(`devis ${devisId} laissé en base — nettoyage impossible`);
    }
    if (!(await socle.supprimerPrestation(NOM_PRESTATION))) {
      info(`prestation « ${NOM_PRESTATION} » laissée en base — nettoyage impossible`);
    }
  }

  return echecs;
}

/**
 * Rend la clé du PREMIER élément visible, ou `null` si aucun ne l'est à temps.
 *
 * Volontairement en scrutation plutôt qu'en `Promise.race` : une attente
 * Playwright qui expire REJETTE, et la course s'arrêterait sur l'expiration de
 * la branche perdante au lieu du succès de l'autre.
 */
async function attendrePremier(candidats, delaiMs) {
  const fin = Date.now() + delaiMs;
  while (Date.now() < fin) {
    for (const [cle, locator] of Object.entries(candidats)) {
      if (await locator.isVisible().catch(() => false)) return cle;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return null;
}

/** « 63,17 » ou « 63.17 » — l'écran francise, la base non. */
function contientPrix(texte, prix) {
  const virgule = fr(prix);
  return texte.includes(virgule) || texte.includes(prix.toFixed(2));
}

function fr(n) {
  return n.toFixed(2).replace(".", ",");
}
