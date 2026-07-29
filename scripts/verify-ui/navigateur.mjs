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

export async function contexteMobile(browser, { largeur, hauteur }) {
  return browser.newContext({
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
