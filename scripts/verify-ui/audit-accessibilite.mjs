import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { contexteMobile, preparerPage, titre, ok, ko, info, detail } from "./navigateur.mjs";

const require = createRequire(import.meta.url);
const SOURCE_AXE = readFileSync(require.resolve("axe-core"), "utf8");

/**
 * Accessibilité mesurée — axe-core, WCAG 2.0/2.1/2.2 niveaux A et AA, à 375 px.
 *
 * UNE SEULE EXEMPTION, et elle est une RÈGLE, pas une liste de sélecteurs qu'il
 * faudrait tenir à jour : les défauts de contraste sur un élément marqué
 * `aria-hidden="true"`.
 *
 * Pourquoi c'est légitime : WCAG 1.4.3 exempte explicitement le texte purement
 * décoratif, et `aria-hidden` est précisément la façon de déclarer qu'un texte
 * est décoratif. Le produit s'en sert pour ses gros chiffres fantômes à 15 %
 * d'opacité, qui répètent un libellé affiché juste à côté.
 *
 * Les exemptions sont COMPTÉES ET AFFICHÉES, jamais silencieuses : une
 * exemption qu'on ne voit plus finit par cacher un vrai défaut.
 */

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

export async function auditAccessibilite(browser, base, chemins, options = {}) {
  titre(options.titre ?? "Accessibilité (axe-core, WCAG A + AA, 375px)");
  let echecs = 0;
  let exemptions = 0;

  const ctx = await contexteMobile(
    browser,
    { largeur: 375, hauteur: 667 },
    options.session ? { storageState: options.session } : {}
  );

  for (const chemin of chemins) {
    const page = await ctx.newPage();
    try {
      await preparerPage(page, base + chemin);
      await page.addScriptTag({ content: SOURCE_AXE });

      const violations = await page.evaluate(async (tags) => {
        const res = await window.axe.run(document, {
          runOnly: { type: "tag", values: tags },
        });
        return res.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          aide: v.help,
          noeuds: v.nodes.map((n) => {
            // axe expose le ratio mesuré et les couleurs en cause : les
            // afficher évite de recalculer à la main, et dit exactement de
            // combien on est loin du seuil.
            const d = (n.any || []).find((c) => c.data && c.data.contrastRatio)?.data;
            return {
              html: (n.html || "").slice(0, 130),
              cible: (n.target || []).join(" "),
              mesure: d
                ? `${d.contrastRatio}:1 (exigé ${d.expectedContrastRatio}) — ${d.fgColor} sur ${d.bgColor}`
                : null,
            };
          }),
        }));
      }, TAGS);

      let reels = 0;
      let exemptesIci = 0;
      const lignes = [];

      for (const v of violations) {
        const decoratifs = v.noeuds.filter(
          (n) => v.id === "color-contrast" && /aria-hidden="true"/.test(n.html)
        );
        const restants = v.noeuds.filter((n) => !decoratifs.includes(n));
        exemptesIci += decoratifs.length;

        if (restants.length > 0) {
          reels++;
          lignes.push(`[${v.impact}] ${v.id} — ${v.aide} (${restants.length})`);
          // Pour le contraste, on liste TOUTES les combinaisons de couleurs
          // distinctes plutôt que les premiers nœuds : sinon on corrige la
          // première, et la suivante n'apparaît qu'au tour d'après. C'est ce
          // qui transformait la mise en conformité en jeu de taupes.
          if (v.id === "color-contrast") {
            const paires = new Map();
            for (const n of restants) {
              if (n.mesure) paires.set(n.mesure, (paires.get(n.mesure) ?? 0) + 1);
            }
            for (const [mesure, n] of paires) {
              lignes.push(`   ${mesure}  ×${n}`);
            }
            const exemple = restants.find((n) => n.cible);
            if (exemple) lignes.push(`   ex. ${exemple.cible}`);
          } else {
            restants.slice(0, 3).forEach((n) => lignes.push(`   ${n.cible}`));
          }
        }
      }

      exemptions += exemptesIci;

      if (reels > 0) {
        echecs += reels;
        ko(chemin);
        lignes.forEach(detail);
      } else {
        ok(
          chemin +
            (exemptesIci
              ? `  (${exemptesIci} contraste${exemptesIci > 1 ? "s" : ""} décoratif${exemptesIci > 1 ? "s" : ""} exempté${exemptesIci > 1 ? "s" : ""})`
              : "")
        );
      }
    } catch (e) {
      echecs++;
      ko(`${chemin} : ${e.message.split("\n")[0]}`);
    }
    await page.close();
  }

  await ctx.close();

  if (exemptions > 0) {
    info(
      `${exemptions} exemption${exemptions > 1 ? "s" : ""} de contraste sur du décoratif ` +
        `(aria-hidden) — WCAG 1.4.3. Vérifier qu'aucune n'est du VRAI contenu.`
    );
  }
  if (echecs === 0) info("aucune violation réelle");
  return echecs;
}
