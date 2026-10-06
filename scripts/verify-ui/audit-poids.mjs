import { contexteMobile, titre, ok, ko, info, detail } from "./navigateur.mjs";

/**
 * Poids RÉELLEMENT téléchargé par le visiteur — pas le tableau du build.
 *
 * POURQUOI CET AUDIT EXISTE. Une régression de poids ne casse rien : la page
 * s'affiche, les tests passent, l'audit de mise en page est vert. Elle se paie
 * en secondes d'attente sur un téléphone en 4G de chantier, et personne ne la
 * voit avant que le visiteur soit parti.
 *
 * Ce dépôt a déjà envoyé **127 ko de Sentry à chaque visiteur**, DSN configuré
 * ou non : un `import * as X` statique fait entrer une bibliothèque dans le
 * bundle même quand son initialisation est conditionnée. Le correctif a divisé
 * le poids de la landing par presque deux — et rien ne protégeait ce gain.
 *
 * On mesure ce que le NAVIGATEUR reçoit, compression comprise : c'est ce que
 * l'artisan attend réellement, là où le « First Load JS » du build est une
 * somme théorique.
 */

/**
 * Budgets par page, en kilo-octets transférés AVANT `load` (JS + CSS, même
 * origine).
 *
 * Calés sur la mesure réelle avec une marge d'environ 15 % : assez pour ne pas
 * crier à chaque ajout légitime, assez serré pour qu'une bibliothèque entière
 * qui rentre dans le bundle fasse échouer la vérification.
 *
 * ⚠️ POURQUOI « AVANT LOAD » ET NON LE TOTAL. Le budget protège une seule
 * chose : le temps que l'artisan attend avant de pouvoir se servir de la page.
 * Jusqu'à #155, tout ce qui descendait descendait pendant le chargement et le
 * total répondait à la question. Depuis, Sentry attend `load` : ses 133 ko
 * comptent dans le total sans faire attendre personne. Juger sur le total
 * revenait à additionner des octets qui coûtent des secondes et des octets qui
 * n'en coûtent aucune — un rouge permanent, pour partie imméritée, qu'on
 * apprend vite à ignorer.
 *
 * Le total reste affiché : il dit ce que la visite coûte en données mobiles.
 * Mais il n'est plus ce qui décide.
 *
 * Un dépassement n'est pas forcément une faute — c'est une décision à prendre
 * en connaissance de cause, et à inscrire ici si elle est assumée.
 */
const BUDGETS_KO = [
  // Mesures au 2026-08-01 : 193 · 192 · 247 ko, stables d'une exécution à l'autre.
  { chemin: "/", quoi: "landing (page d'acquisition)", budget: 225 },
  { chemin: "/demo", quoi: "démo publique", budget: 225 },
  // Le surplus est le client d'authentification Supabase — nécessaire ici, et
  // seulement ici. C'est la raison pour laquelle le budget n'est pas commun.
  { chemin: "/login", quoi: "connexion", budget: 285 },
];

/** Ressources fournies par la plateforme au déploiement, absentes en local. */
const HORS_PERIMETRE = /\/_vercel\//;

/**
 * Sentry est-il RÉELLEMENT arrivé dans cette page ? — observé, jamais déduit.
 *
 * Le SDK expose `window.__SENTRY__` une fois initialisé. C'est le seul signe
 * fiable : son fichier est haché (`6205.bf0084…js`), son nom ne contient donc
 * pas « sentry », et son absence de l'environnement du SHELL ne dit rien de ce
 * que sert le serveur mesuré. Depuis #155 il n'est demandé qu'après `load` —
 * d'où l'attente, plutôt qu'une lecture immédiate.
 */
async function sentryCharge(page) {
  try {
    await page.waitForFunction(() => Boolean(window.__SENTRY__), null, { timeout: 5_000 });
    return true;
  } catch {
    return false;
  }
}

export async function auditPoids(browser, base) {
  titre("Poids téléchargé sur téléphone");
  let echecs = 0;
  let sentryObserve = false;

  for (const { chemin, quoi, budget } of BUDGETS_KO) {
    // Un contexte NEUF par page : sinon la deuxième page réutilise le cache de
    // la première, ses ressources partagées ne sont plus transférées, et le
    // budget est « tenu » par un cache que le visiteur n'a pas.
    const ctx = await contexteMobile(browser, { largeur: 375, hauteur: 667 });
    const page = await ctx.newPage();
    const parType = { js: 0, css: 0, avantLoad: 0 };
    const plusLourds = [];
    /**
     * Quand `load` s'est-il produit ? — pour séparer ce qui FAIT ATTENDRE du
     * reste.
     *
     * Avant #155, la distinction n'existait pas : tout ce qui descendait
     * descendait pendant le chargement. Depuis, Sentry attend `load` — ses
     * 133 ko comptent encore dans le total sans retarder personne. Un budget qui
     * les additionne au reste juge deux choses différentes sous un seul chiffre,
     * et devient rouge pour une raison qu'on finit par ignorer.
     *
     * `Infinity` tant que `load` n'a pas eu lieu : une requête qui se termine
     * avant est forcément partie avant.
     */
    let loadA = Infinity;
    page.on("load", () => {
      if (loadA === Infinity) loadA = Date.now();
    });
    /**
     * Les tailles se lisent une fois la requête TERMINÉE, et de façon
     * asynchrone : on garde les promesses pour les attendre avant de conclure.
     * Sans ça, la somme est celle des requêtes qui ont eu le temps de répondre —
     * autrement dit un chiffre différent à chaque exécution.
     */
    const mesures = [];

    page.on("requestfinished", (req) => {
      const url = req.url();
      if (!url.startsWith(base) || HORS_PERIMETRE.test(url)) return;
      const type = url.includes(".css") ? "css" : url.includes(".js") ? "js" : null;
      if (!type) return;
      mesures.push(
        req
          .sizes()
          .then((s) => {
            // `responseBodySize` = octets réellement transmis, compression
            // comprise. Le header `content-length`, lui, est absent dès que la
            // réponse est chunked — et Next l'est : compter dessus donnait
            // « 0 ko » pour la landing entière, un vert parfaitement faux.
            const taille = s.responseBodySize;
            // Playwright rend une taille négative pour une réponse servie
            // depuis le cache : la compter donnerait un total négatif — ce qui
            // s'est produit, et passait pour un budget largement tenu.
            if (!(taille > 0)) return;
            parType[type] += taille;
            // `startTime` de Playwright est en millisecondes depuis 1970, comme
            // `Date.now()` : les deux sont comparables. On classe sur le DÉPART
            // de la requête, pas sur son arrivée — une requête partie avant
            // `load` dispute la bande passante à l'affichage, même si elle
            // finit après.
            let depart = 0;
            try {
              depart = req.timing().startTime;
            } catch {
              depart = 0;
            }
            const avantLoad = !(depart > 0) || depart < loadA;
            if (avantLoad) parType.avantLoad += taille;
            plusLourds.push({ url: url.replace(base, ""), ko: taille / 1024, avantLoad });
          })
          .catch(() => {})
      );
    });

    try {
      // Pas de balayage de la page ici : faire défiler déclencherait le
      // préchargement de toutes les routes liées, et la mesure dépendrait alors
      // de la LONGUEUR de la page. On mesure l'ouverture, préchargements du
      // premier écran compris — ce que le visiteur attend vraiment.
      await page.goto(base + chemin, { waitUntil: "networkidle", timeout: 60_000 });
      await Promise.all(mesures);
      if (!sentryObserve) sentryObserve = await sentryCharge(page);
      const totalKo = (parType.js + parType.css) / 1024;

      // Le budget juge ce qui FAIT ATTENDRE, c'est-à-dire ce qui est parti
      // avant `load`. Le total reste affiché : il dit ce que coûte la visite en
      // données mobiles, qui se paie aussi, mais pas en secondes d'attente.
      const avantKo = parType.avantLoad / 1024;
      const apresKo = totalKo - avantKo;
      const suite = apresKo > 1 ? ` · +${apresKo.toFixed(0)} ko après load` : "";

      if (avantKo > budget) {
        echecs++;
        ko(`${quoi} — ${avantKo.toFixed(0)} ko avant load pour un budget de ${budget} ko${suite}`);
        detail(`JS ${(parType.js / 1024).toFixed(0)} ko · CSS ${(parType.css / 1024).toFixed(0)} ko · total ${totalKo.toFixed(0)} ko`);
        plusLourds
          .sort((a, b) => b.ko - a.ko)
          .slice(0, 4)
          .forEach((r) => detail(`${r.ko.toFixed(0)} ko — ${r.url}${r.avantLoad ? "" : "   (après load)"}`));
      } else {
        ok(`${quoi} — ${avantKo.toFixed(0)} ko avant load (budget ${budget})${suite}`);
      }
    } catch (e) {
      echecs++;
      ko(`${quoi} — ${chemin} : ${e.message.split("\n")[0]}`);
    }
    await page.close();
    await ctx.close();
  }

  if (echecs === 0) info("aucune page ne dépasse son budget de téléchargement");

  // Ce qu'on vient de peser — dit d'après ce qu'on a VU, pas d'après le shell.
  //
  // Sentry est chargé par `import()` dès qu'un DSN existe. Sans DSN — le cas en
  // local — le SDK n'est même pas demandé.
  //
  // MESURÉ LE 2026-09-06, les deux côtés :
  //
  //     page        local (sans DSN)   production   budget
  //     landing        193 ko            376 ko      225
  //     démo           192 ko            375 ko      225
  //     connexion      247 ko            448 ko      285
  //
  // Soit ~180 ko d'écart, dont 133 ko pour le seul chunk Sentry ; le reste
  // vient de ce que Vercel ajoute. Cet audit annonçait donc « aucun
  // dépassement » pendant que la landing servie dépassait de 67 %.
  //
  // ⚠️ CE CONSTAT A ENSUITE ÉTÉ MAL RENDU, et c'est la raison de ce bloc.
  //
  // La note se décidait sur `process.env.NEXT_PUBLIC_SENTRY_DSN` — l'
  // environnement du SHELL, qui ne dit rien de ce que sert le serveur mesuré.
  // Lancé avec `--base https://1minpro.com` le 2026-10-06, l'audit affichait
  // donc « mesuré SANS Sentry — la production charge ~180 ko de plus » juste
  // au-dessus d'une liste où figurait le chunk Sentry de 133 ko, et conseillait
  // de peser la production à qui venait de le faire. Un contrôle qui parle d'un
  // environnement qu'il ne regarde pas est pire que muet : il désinforme avec
  // l'autorité d'une mesure.
  //
  // On observe donc, par `window.__SENTRY__` sur la page réellement servie.
  if (sentryObserve) {
    info("chiffres ci-dessus Sentry COMPRIS — SDK observé chargé sur le serveur mesuré");
    // Les octets restent, l'attente non : depuis #155 le SDK n'est demandé
    // qu'après `load`. Ce budget pèse ce qui descend, pas ce qui fait attendre
    // — et les deux ont cessé d'aller ensemble. Qui veut l'attente la mesure.
    console.log(
      "      Ce qu'il coûte en ATTENTE :  node scripts/mesurer-chemin-critique.mjs --base " +
        base +
        " --bloquer sentry"
    );
  } else {
    info("mesuré SANS Sentry — le SDK n'a pas été observé sur le serveur mesuré");
    console.log("      Peser ce que l'artisan reçoit vraiment :  npm run verify:ui:prod");
  }
  return echecs;
}
