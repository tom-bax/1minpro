#!/usr/bin/env node
/**
 * Ce module retarde-t-il la page, ou arrive-t-il après ? — mesuré, pas supposé.
 *
 *   node scripts/mesurer-chemin-critique.mjs --base https://1minpro.com --bloquer sentry
 *   node scripts/mesurer-chemin-critique.mjs --base http://localhost:4332 --chemin /login
 *
 * POURQUOI CE SCRIPT EXISTE, EN PLUS DE `audit-poids`.
 *
 * `audit-poids` somme les octets jusqu'à `networkidle`. C'est utile, mais ça ne
 * répond pas à la question qui décide : **combien de temps l'artisan attend-il
 * avant de pouvoir se servir de la page ?** Un module lourd qui arrive APRÈS le
 * chargement ne coûte rien à l'usage ; le même module pendant le chargement
 * vole de la bande passante à ce qui doit s'afficher.
 *
 * Sans cette distinction, on arbitre à l'aveugle. Avec elle, la décision se
 * prend en cinq secondes — et elle a déjà servi une fois : Sentry coûtait
 * +2,48 s sur la landing de production, il coûte désormais +0,05 s.
 *
 * On charge DEUX fois la même page dans les mêmes conditions réseau, une fois
 * avec le module bloqué. L'écart est son prix réel.
 */

import { chromium } from "playwright-core";

const argv = process.argv.slice(2);
const arg = (nom, defaut) => {
  const i = argv.indexOf(`--${nom}`);
  return i > -1 ? argv[i + 1] : defaut;
};

const BASE = arg("base", "http://localhost:4311");
const CHEMIN = arg("chemin", "/");
const MOTIF = new RegExp(arg("bloquer", "sentry"), "i");

/**
 * 4G médiocre, telle qu'un artisan la subit sur un chantier. Chiffres de la
 * préconfiguration « Slow 4G » de Chrome DevTools — pas inventés pour
 * l'occasion. Mesurer en fibre ne dit rien du terrain.
 */
const RESEAU = {
  offline: false,
  downloadThroughput: (1.6 * 1024 * 1024) / 8,
  uploadThroughput: (750 * 1024) / 8,
  latency: 150,
};

const vert = (s) => `\x1b[32m${s}\x1b[0m`;
const rouge = (s) => `\x1b[31m${s}\x1b[0m`;
const gras = (s) => `\x1b[1m${s}\x1b[0m`;

async function mesurer(navigateur, bloquer) {
  const ctx = await navigateur.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", RESEAU);
  if (bloquer) await page.route(MOTIF, (r) => r.abort());

  const t0 = Date.now();
  let moduleMs = null;
  page.on("request", (r) => {
    if (!bloquer && moduleMs === null && MOTIF.test(r.url())) moduleMs = Date.now() - t0;
  });

  await page.goto(BASE + CHEMIN, { waitUntil: "domcontentloaded", timeout: 180_000 });
  const dom = Date.now() - t0;
  // `load` est LE jalon qui compte : les ressources initiales sont arrivées, la
  // page est utilisable. `networkidle` inclut les préchargements spéculatifs,
  // qui ne font attendre personne.
  await page.waitForLoadState("load", { timeout: 180_000 });
  const load = Date.now() - t0;
  await page.waitForLoadState("networkidle", { timeout: 180_000 });
  const idle = Date.now() - t0;

  await page.close();
  await ctx.close();
  return { dom, load, idle, moduleMs };
}

const navigateur = await chromium.launch({ channel: "chrome", headless: true });
const avec = await mesurer(navigateur, false);
const sans = await mesurer(navigateur, true);
await navigateur.close();

const s = (n) => (n / 1000).toFixed(2).padStart(6) + " s";
console.log(gras(`\n  ${BASE}${CHEMIN} — module bloqué : /${MOTIF.source}/`));
console.log("  Réseau simulé : 4G médiocre (1,6 Mb/s · 150 ms)\n");
console.log("  jalon          |    chargé |    bloqué |  écart");
console.log("  ---------------|-----------|-----------|--------");
for (const [nom, cle] of [
  ["DOM prêt", "dom"],
  ["load", "load"],
  ["réseau calme", "idle"],
]) {
  const d = (avec[cle] - sans[cle]) / 1000;
  console.log(`  ${nom.padEnd(14)} | ${s(avec[cle])} | ${s(sans[cle])} | ${d.toFixed(2).padStart(6)} s`);
}

if (avec.moduleMs === null) {
  console.log(`\n  ● aucune requête ne correspond à /${MOTIF.source}/ — module absent de ce build ?`);
  process.exit(0);
}
const apresChargement = avec.moduleMs >= avec.load;
console.log(
  `\n  demandé à ${(avec.moduleMs / 1000).toFixed(2)} s · load à ${(avec.load / 1000).toFixed(2)} s`
);
console.log(
  apresChargement
    ? vert("  ✓ demandé APRÈS le chargement — il ne concurrence plus le chemin critique.")
    : rouge("  ✗ demandé PENDANT le chargement — il vole de la bande passante à l'affichage.")
);
process.exit(apresChargement ? 0 : 1);
