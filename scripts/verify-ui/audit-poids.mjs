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
 * Budgets par page, en kilo-octets transférés (JS + CSS, même origine).
 *
 * Calés sur la mesure réelle avec une marge d'environ 15 % : assez pour ne pas
 * crier à chaque ajout légitime, assez serré pour qu'une bibliothèque entière
 * qui rentre dans le bundle fasse échouer la vérification.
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

export async function auditPoids(browser, base) {
  titre("Poids téléchargé sur téléphone");
  let echecs = 0;

  for (const { chemin, quoi, budget } of BUDGETS_KO) {
    // Un contexte NEUF par page : sinon la deuxième page réutilise le cache de
    // la première, ses ressources partagées ne sont plus transférées, et le
    // budget est « tenu » par un cache que le visiteur n'a pas.
    const ctx = await contexteMobile(browser, { largeur: 375, hauteur: 667 });
    const page = await ctx.newPage();
    const parType = { js: 0, css: 0 };
    const plusLourds = [];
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
            plusLourds.push({ url: url.replace(base, ""), ko: taille / 1024 });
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
      const totalKo = (parType.js + parType.css) / 1024;

      if (totalKo > budget) {
        echecs++;
        ko(`${quoi} — ${totalKo.toFixed(0)} ko pour un budget de ${budget} ko`);
        detail(`JS ${(parType.js / 1024).toFixed(0)} ko · CSS ${(parType.css / 1024).toFixed(0)} ko`);
        plusLourds
          .sort((a, b) => b.ko - a.ko)
          .slice(0, 4)
          .forEach((r) => detail(`${r.ko.toFixed(0)} ko — ${r.url}`));
      } else {
        ok(`${quoi} — ${totalKo.toFixed(0)} ko (budget ${budget})`);
      }
    } catch (e) {
      echecs++;
      ko(`${quoi} — ${chemin} : ${e.message.split("\n")[0]}`);
    }
    await page.close();
    await ctx.close();
  }

  if (echecs === 0) info("aucune page ne dépasse son budget de téléchargement");

  // Ce qu'on N'A PAS pesé, et qui pèsera chez l'artisan.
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
  // Un vert obtenu sur une configuration que la production n'utilise pas n'est
  // pas un vert — on le DIT, plutôt que de le laisser croire.
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) {
    info("mesuré SANS Sentry (NEXT_PUBLIC_SENTRY_DSN absent) — la production charge ~180 ko de plus");
    console.log(
      "      Peser la vraie prod :  node scripts/verify-ui/run.mjs --base https://1minpro.com"
    );
  }
  return echecs;
}
