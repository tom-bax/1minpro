import { chromium } from "playwright-core";

/**
 * Socle commun des vérifications d'interface.
 *
 * DÉTERMINISME. Trois pièges rendaient les mesures instables, et chacun a
 * produit au moins un faux diagnostic pendant la mise au point :
 *
 *   1. les blocs animés au scroll (`Reveal`) n'ont leur taille finale qu'une
 *      fois croisés par l'IntersectionObserver — sans balayage, on mesure un
 *      DOM partiel et on rate des sections entières ;
 *   2. `prefers-reduced-motion` non forcé laisse des transitions en cours au
 *      moment de la mesure ;
 *   3. une page sans `<meta name="viewport">` est rendue par Chrome dans un
 *      layout viewport de 980 px — l'émulation mobile ne veut alors plus rien
 *      dire. Next l'émet, mais un banc qui injecte du HTML doit y penser.
 *
 * Le navigateur utilisé est le Chrome DÉJÀ INSTALLÉ (`channel: "chrome"`) :
 * aucun téléchargement, et c'est un moteur réel, pas une approximation.
 */

/** iPhone SE — le pire cas courant. iPhone 14 — le plus répandu. */
export const VIEWPORTS_MOBILES = [
  { nom: "iPhone SE", largeur: 375, hauteur: 667 },
  { nom: "iPhone 14", largeur: 390, hauteur: 844 },
];

export const UA_IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 " +
  "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

export async function ouvrirNavigateur() {
  return chromium.launch({ channel: "chrome" });
}

/**
 * @param options  passé tel quel à `newContext` — notamment `storageState`
 *                 pour rejouer une session déjà ouverte (écrans `/app/**`).
 */
export async function contexteMobile(browser, { largeur, hauteur }, options = {}) {
  return browser.newContext({
    ...options,
    viewport: { width: largeur, height: hauteur },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
    userAgent: UA_IPHONE,
  });
}

/**
 * Amène la page dans un état mesurable : chargée, entièrement révélée, stable.
 */
export async function preparerPage(page, url) {
  await page.goto(url, { waitUntil: "networkidle", timeout: 60_000 });
  await page.evaluate(async () => {
    const pas = Math.round(window.innerHeight * 0.7);
    for (let y = 0; y < document.body.scrollHeight; y += pas) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 100));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(600);
  await verifierCssVivant(page, url);
}

/**
 * Refuse de mesurer une page dont la FEUILLE DE STYLE n'agit pas.
 *
 * Le contrôle existant vérifie que le serveur sert bien NOTRE build. Il ne
 * vérifie pas que les utilitaires sont réellement appliqués à la page mesurée —
 * et c'est cet écart qui produit les faux diagnostics les plus convaincants :
 * sans CSS, un `aside` masqué redevient visible, un `inline-flex` retombe en
 * `inline`, et des dizaines d'éléments se retrouvent à 1×1 px. L'audit rapporte
 * alors des cibles tactiles minuscules qui n'existent pas.
 *
 * La sonde est directe : on pose un élément portant `hidden` et on demande au
 * navigateur ce qu'il en calcule. Si ce n'est pas `none`, aucune mesure prise
 * sur cette page ne veut rien dire — on s'arrête plutôt que de rapporter.
 */
async function verifierCssVivant(page, url) {
  const { applique, feuilles } = await page.evaluate(() => {
    const sonde = document.createElement("div");
    sonde.className = "hidden";
    document.body.appendChild(sonde);
    const resultat = getComputedStyle(sonde).display;
    sonde.remove();
    return {
      applique: resultat,
      feuilles: document.querySelectorAll('link[rel="stylesheet"][href*="/_next/static/css/"]').length,
    };
  });

  // Certaines pages mesurees sont AUTONOMES par conception : les ecrans
  // d'echec des routes PDF portent leur propre `<style>` en ligne et ne
  // referencent aucune feuille du site (cf. lib/devis/pdf-blocked-page.ts).
  // Leur absence d'utilitaires n'est pas une panne — c'est leur definition.
  if (feuilles === 0) return;

  if (applique !== "none") {
    throw new Error(
      [
        "feuille de style INACTIVE sur " + url,
        "      La classe `hidden` calcule `display: " + applique + "` au lieu de `none`.",
        "      Toute mesure prise ici inventerait des defauts : sans CSS, les",
        "      elements masques redeviennent visibles et s'effondrent a 1x1 px.",
        "      Cause la plus frequente : un serveur d'un essai precedent squatte",
        "      le port et sert un build perime.",
      ].join(String.fromCharCode(10))
    );
  }
}

// ── Affichage ────────────────────────────────────────────────────────────────
export const vert = (s) => `\x1b[32m${s}\x1b[0m`;
export const rouge = (s) => `\x1b[31m${s}\x1b[0m`;
export const jaune = (s) => `\x1b[33m${s}\x1b[0m`;
export const gras = (s) => `\x1b[1m${s}\x1b[0m`;

export function titre(s) {
  console.log(`\n${gras("→ " + s)}`);
}
export function ok(s) {
  console.log(`  ${vert("✓")} ${s}`);
}
export function ko(s) {
  console.log(`  ${rouge("✗")} ${s}`);
}
export function info(s) {
  console.log(`  ${jaune("●")} ${s}`);
}
export function detail(s) {
  console.log(`      ${s}`);
}
