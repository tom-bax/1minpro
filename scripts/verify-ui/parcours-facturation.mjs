import { titre, ok, ko, info, detail, contexteMobile } from "./navigateur.mjs";

/**
 * Parcours de l'ARTISAN : facturer un devis accepté. C'est ainsi qu'il encaisse.
 *
 * POURQUOI CE PARCOURS. `emettreFacture` attribue un numéro de séquence légale
 * et écrit une facture définitive. Ses règles comptables sont testées à part
 * (`emission-guard`), mais le GESTE — cliquer « Facturer » depuis le chantier et
 * obtenir une facture — n'était exercé nulle part. Or c'est le seul geste du
 * produit dont dépend l'argent qui rentre.
 *
 * POURQUOI IL AVAIT ÉTÉ RETIRÉ, ET CE QUI CHANGE. Une première version gelait
 * la suite entière. La cause : après la soumission, le composant fait
 * `router.push()` PUIS `router.refresh()` — attendre `networkidle` derrière ça
 * n'aboutit jamais, le rafraîchissement relançant du trafic. On attend donc
 * l'URL d'arrivée, signal produit par le serveur, et rien d'autre.
 *
 * ON REGARDE LA BASE, PAS L'ÉCRAN. Un « Facture émise ✅ » peut s'afficher sans
 * qu'aucune ligne n'ait été écrite : c'est le défaut que ce dépôt corrige
 * partout ailleurs.
 */

/** Le devis reste-t-il facturable ? On ne devine pas, on demande à la base. */
export async function parcoursFacturation(browser, base, session, lireDevisFacturable, lireFactures) {
  titre("Parcours de l'artisan — facturer un devis accepté (375px)");

  const devis = await lireDevisFacturable();
  if (!devis) {
    // Le parcours écrit une facture : rejoué sur le même socle, il n'a plus de
    // devis libre. Le DIRE, plutôt qu'échouer sur un faux défaut — et plutôt
    // que de se taire, ce qui ferait passer un contrôle sauté pour un contrôle
    // qui passe.
    info("aucun devis accepté sans facture — rejouer après « node scripts/db-local.mjs --reinitialiser »");
    return 0;
  }

  const avant = await lireFactures(devis.id);
  if (avant === null) {
    ko("factures illisibles avant le parcours — on ne saurait pas conclure");
    return 1;
  }

  // `{ storageState: session }`, JAMAIS `{ ...session }` : l etat est ignore en
  // silence et la page repart sur /login, ce qui fait chercher un defaut
  // d authentification qui n existe pas. Deja perdu une execution la-dessus.
  const ctx = await contexteMobile(browser, { largeur: 375, hauteur: 812 }, { storageState: session });
  const page = await ctx.newPage();
  const erreursConsole = [];
  page.on("console", (m) => {
    if (m.type() === "error") erreursConsole.push(m.text());
  });

  let echecs = 0;
  try {
    await page.goto(`${base}/app/devis/${devis.id}`, { waitUntil: "domcontentloaded", timeout: 60_000 });
    ok(`ouverture du devis ${devis.numero}`);

    // « Facturer » n'existe QUE sur un devis accepté : sa présence est déjà une
    // affirmation sur l'écran, pas seulement un point de départ.
    const facturer = page.getByRole("button", { name: /facturer/i }).first();
    await facturer.waitFor({ state: "visible", timeout: 20_000 });
    await facturer.click();
    ok("le bouton « Facturer » est atteignable et ouvre le dialogue");

    const dialogue = page.getByRole("dialog");
    await dialogue.waitFor({ state: "visible", timeout: 20_000 });

    const soumettre = dialogue.locator('button[type="submit"]');
    await soumettre.waitFor({ state: "visible", timeout: 20_000 });
    await soumettre.click();

    // LE point de stabilité : l'arrivée sur la liste des factures est décidée
    // par le composant APRÈS un succès. Ni `networkidle` (jamais atteint à
    // cause de `router.refresh()`), ni la disparition du dialogue (déjà vraie
    // dans certains cas avant même le clic).
    await page.waitForURL((u) => u.pathname === "/app/factures", { timeout: 45_000 });
    ok("l'artisan est mené à ses factures");

    const apres = await lireFactures(devis.id);
    if (apres === null) {
      throw new Error("factures illisibles après le parcours");
    }
    if (apres.length !== avant.length + 1) {
      throw new Error(
        `${apres.length - avant.length} facture(s) écrite(s) au lieu d'une — l'écran a pu annoncer un succès sans rien enregistrer`
      );
    }
    const nouvelle = apres.find((f) => !avant.some((a) => a.id === f.id));
    if (!nouvelle.numero) throw new Error("facture écrite SANS numéro de séquence légale");
    ok(`la facture est ENREGISTRÉE — ${nouvelle.numero}, type « ${nouvelle.type} »`);

    // Une facture sans montant part chez le client et ne se réclame pas.
    if (!(Number(nouvelle.total_ttc) > 0)) {
      throw new Error(`facture écrite avec un total TTC de ${nouvelle.total_ttc}`);
    }
    ok(`montant repris du devis — ${Number(nouvelle.total_ttc).toFixed(2)} € TTC`);

    // ── Corriger la facture par un avoir ────────────────────────────────────
    //
    // La suite naturelle du geste : une facture émise ne se supprime pas et ne
    // se modifie pas ; la seule correction admise est un avoir. `creerAvoir`
    // était écrit, testé et complet — mais AUCUNE interface ne l'appelait.
    // L'artisan qui s'était trompé de montant n'avait aucune issue.
    const corriger = page.getByRole("button", { name: /corriger/i }).first();
    await corriger.waitFor({ state: "visible", timeout: 20_000 });
    await corriger.click();
    ok("« Corriger » est proposé sur la facture émise");

    const dialogueAvoir = page.getByRole("dialog");
    await dialogueAvoir.waitFor({ state: "visible", timeout: 20_000 });
    await dialogueAvoir.locator("#motif").fill("Erreur de quantité — vérification automatique");
    await dialogueAvoir.locator('button[type="submit"]').click();

    // L'avoir ne change pas d'URL : on attend que la BASE l'ait enregistré.
    // Attendre un élément d'écran ferait dépendre le contrôle du rendu, alors
    // que ce qui compte est l'écriture comptable.
    const fin = Date.now() + 45_000;
    let avecAvoir = null;
    while (Date.now() < fin) {
      const lu = await lireFactures(devis.id);
      if (lu && lu.some((f) => f.type === "avoir")) {
        avecAvoir = lu;
        break;
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    if (!avecAvoir) throw new Error("aucun avoir enregistré après la correction");

    const avoir = avecAvoir.find((f) => f.type === "avoir");
    if (!avoir.numero) throw new Error("avoir écrit SANS numéro de séquence légale");
    ok(`l'avoir est ENREGISTRÉ — ${avoir.numero}`);

    // Le point qui compte vraiment : sans ce changement de statut, l'avoir
    // existe MAIS la facture annulée figure toujours comme due au registre.
    const origine = avecAvoir.find((f) => f.id === nouvelle.id);
    if (origine?.statut !== "annulee") {
      throw new Error(
        `la facture d'origine est restée « ${origine?.statut} » : le registre la montre encore due`
      );
    }
    ok(`la facture ${nouvelle.numero} est passée « annulée »`);
  } catch (e) {
    echecs++;
    ko(`facturation impossible : ${e.message.split("\n")[0]}`);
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
  }

  if (echecs === 0) {
    info("l'artisan peut facturer depuis son chantier, et corriger sa facture par un avoir");
  }
  return echecs;
}
