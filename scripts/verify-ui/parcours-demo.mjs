import { contexteMobile, preparerPage, titre, ok, ko, info, detail } from "./navigateur.mjs";

/**
 * Parcours réel de /demo sur un téléphone : choisir un métier, décrire un
 * chantier, générer, lire le devis.
 *
 * POURQUOI CE PARCOURS PRÉCISÉMENT. C'est l'entonnoir d'acquisition, et c'est
 * le seul chemin complet du produit qui ne demande AUCUN compte — donc le seul
 * qu'une vérification automatique peut traverser de bout en bout. Si les
 * corrections de mise en page tiennent ici, elles tiennent là où ça compte.
 *
 * La dernière cellule du tableau (« Total HT ») sert de témoin : c'est
 * exactement celle qui était invisible et inatteignable avant #72.
 */

export async function parcoursDemo(browser, base) {
  titre("Parcours /demo de bout en bout (375px)");

  const ctx = await contexteMobile(browser, { largeur: 375, hauteur: 667 });
  const page = await ctx.newPage();

  const erreurs = [];
  page.on("console", (m) => {
    // Le message de console pour une ressource manquante ne nomme PAS l'URL :
    // on le laisse de côté, `response` ci-dessous dit exactement quoi manque.
    const t = m.text();
    // Même exemption que pour les 404 ci-dessous, sous une autre forme : depuis
    // que `X-Content-Type-Options: nosniff` est posé, le 404 HTML de
    // `/_vercel/insights/script.js` — absent en local, injecté au déploiement —
    // n'est plus deviné comme du script mais REFUSÉ, ce qui produit une erreur
    // console nommant l'URL. Le comportement est correct des deux côtés :
    // l'en-tête fait son travail, et le script existe en production.
    const plateforme = t.includes("/_vercel/");
    if (m.type() === "error" && !/Failed to load resource/.test(t) && !plateforme) {
      erreurs.push(t.slice(0, 160));
    }
  });
  page.on("pageerror", (e) => erreurs.push("pageerror: " + e.message.slice(0, 160)));
  page.on("response", (r) => {
    const url = r.url().replace(base, "");
    // `/_vercel/*` est fourni PAR LA PLATEFORME au déploiement (mesure
    // d'audience sans cookie) : absent d'un build local, forcément 404. Ce
    // n'est pas un défaut du produit, et le signaler noierait les vrais.
    if (r.status() >= 400 && !url.startsWith("/_vercel/")) {
      erreurs.push(`${r.status()} sur ${url}`);
    }
  });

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
      ko(`${nom} — ${e.message.split("\n")[0].slice(0, 120)}`);
      return false;
    }
  };

  try {
    await etape("ouverture de /demo", () => preparerPage(page, base + "/demo"));

    await etape("« Faire mon premier devis » mène aux métiers", async () => {
      await page.getByRole("button", { name: /premier devis/i }).first().click();
      await page.waitForTimeout(800);
    });

    await etape("choix du métier", async () => {
      await page.getByText(/plaquiste/i).first().click({ timeout: 15_000 });
      await page.waitForTimeout(1200);
    });

    await etape("description du chantier", async () => {
      const zone = page.locator("textarea").first();
      await zone.waitFor({ state: "visible", timeout: 15_000 });
      await zone.fill("Cloison placo BA13 de 12 m² dans le séjour, bandes et finition");
      await page.waitForTimeout(300);
    });

    const genere = await etape("génération du devis", async () => {
      await page.getByRole("button", { name: /générer|devis/i }).last().click({ timeout: 15_000 });
      // Le repli déterministe côté serveur répond même sans clé IA.
      await page.waitForSelector("#devis-print table", { timeout: 60_000 });
      await page.waitForTimeout(800);
    });

    if (genere) {
      const r = await page.evaluate(() => {
        const table = document.querySelector("#devis-print table");
        const conteneur = table?.parentElement ?? null;
        const cellules = [...document.querySelectorAll("#devis-print td")];
        const derniere = cellules[cellules.length - 1];
        return {
          largeurTable: table ? Math.round(table.getBoundingClientRect().width) : null,
          overflowX: conteneur ? getComputedStyle(conteneur).overflowX : null,
          defilable: conteneur ? conteneur.scrollWidth > conteneur.clientWidth : false,
          texte: derniere?.textContent?.trim() ?? null,
        };
      });

      // Le tableau DÉPASSE forcément 375 px : ce qui compte est qu'on puisse
      // l'atteindre. C'est la différence exacte entre rogné et défilable.
      if (r.defilable || r.overflowX === "auto" || r.overflowX === "scroll") {
        ok(`devis lisible — tableau ${r.largeurTable}px défilable, dernier total « ${r.texte} »`);
      } else {
        echecs++;
        ko(`devis rogné — tableau ${r.largeurTable}px dans un conteneur non défilable`);
      }
    }

    if (erreurs.length > 0) {
      echecs++;
      ko(`${erreurs.length} erreur(s) console pendant le parcours`);
      erreurs.slice(0, 5).forEach(detail);
    } else {
      info("aucune erreur console sur tout le parcours");
    }
  } finally {
    await ctx.close();
  }

  return echecs;
}
