import { titre, ok, ko, info, detail, contexteMobile } from "./navigateur.mjs";

/**
 * Parcours de l'ARTISAN : mettre un prix à lui dans son catalogue.
 *
 * POURQUOI CE PARCOURS. C'est le geste qui ALLUME le wedge. `generate.ts`
 * bascule sur les prix réels de l'artisan dès que son catalogue est non vide ;
 * catalogue vide, il chiffre au « prix de marché » — et l'artisan reçoit un
 * devis calibré sur des tarifs qui ne sont pas les siens, impossible à
 * distinguer d'un devis juste. Tout le produit tient à ce que ce geste marche.
 *
 * L'import collé passe par l'IA et n'est donc pas exercé ici (budget). La
 * SAISIE MANUELLE, elle, ne dépend de rien : c'est aussi le recours de
 * l'artisan quand l'import se trompe. Elle n'était couverte par aucun contrôle.
 *
 * ON REGARDE LA BASE, PAS L'ÉCRAN. « Prestation ajoutée » peut s'afficher sans
 * qu'aucune ligne n'ait été écrite — et une prestation désactivée qui continue
 * de chiffrer est pire encore : elle est invisible ET active.
 */

/** Nom unique : le parcours doit pouvoir se rejouer sans confondre ses traces. */
const NOM = `Vérification — cloison ${Date.now().toString().slice(-6)}`;
const PRIX = "47.5";

export async function parcoursCatalogue(browser, base, session, lirePrestation, supprimerPrestation) {
  titre("Parcours de l'artisan — ajouter un prix à son catalogue (375px)");

  const ctx = await contexteMobile(browser, { largeur: 375, hauteur: 812 }, { storageState: session });
  const page = await ctx.newPage();
  const erreursConsole = [];
  page.on("console", (m) => {
    if (m.type() === "error") erreursConsole.push(m.text());
  });

  let echecs = 0;
  try {
    await page.goto(`${base}/app/prestations`, { waitUntil: "domcontentloaded", timeout: 60_000 });

    const ouvrir = page.getByRole("button", { name: /nouvelle prestation/i }).first();
    await ouvrir.waitFor({ state: "visible", timeout: 20_000 });
    await ouvrir.click();
    ok("« Nouvelle prestation » ouvre le formulaire");

    const dialogue = page.getByRole("dialog");
    await dialogue.waitFor({ state: "visible", timeout: 20_000 });
    await dialogue.locator("#nom").fill(NOM);
    await dialogue.locator("#prix_mo_unitaire_ht").fill(PRIX);
    await dialogue.locator('button[type="submit"]').click();

    // On attend l'ÉCRITURE, pas un élément d'écran : ce qui compte ici est que
    // le prix existe en base, puisque c'est la base que lit le générateur.
    const creee = await attendre(() => lirePrestation(NOM), 45_000);
    if (!creee) throw new Error("aucune prestation enregistrée après la soumission");
    ok(`la prestation est ENREGISTRÉE — « ${creee.nom} »`);

    // Un prix mal repris est pire qu'un prix absent : le devis part chez le
    // client avec un montant que l'artisan n'a jamais saisi.
    if (Number(creee.prix_mo_unitaire_ht) !== Number(PRIX)) {
      throw new Error(
        `prix enregistré ${creee.prix_mo_unitaire_ht} au lieu de ${PRIX} — le devis chiffrerait faux`
      );
    }
    ok(`le prix est repris à l'identique — ${Number(creee.prix_mo_unitaire_ht).toFixed(2)} € HT`);

    if (creee.actif !== true) {
      // Une prestation créée inactive ne sert à rien : elle n'entre pas dans
      // le prompt, et l'artisan croit son catalogue rempli.
      throw new Error("prestation créée INACTIVE — elle ne servirait à aucun chiffrage");
    }
    ok("elle est active, donc elle chiffrera");
  } catch (e) {
    echecs++;
    ko(`catalogue : ${e.message.split("\n")[0]}`);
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
    // Le parcours ÉCRIT dans le catalogue : sans ce nettoyage, chaque exécution
    // y laisse une ligne, et le développeur finit par voir son catalogue de
    // vérification pollué de prestations qu'il n'a pas saisies. Une suite qui
    // laisse des traces dans les données de l'utilisateur perd sa confiance.
    const nettoye = await supprimerPrestation(NOM);
    if (!nettoye) info(`prestation « ${NOM} » laissée en base — nettoyage impossible`);
  }

  if (echecs === 0) info("l'artisan peut poser ses propres prix — c'est ce qui allume le wedge");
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
