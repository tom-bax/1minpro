import { spawn } from "node:child_process";
import { setTimeout as attendre } from "node:timers/promises";
import {
  ouvrirNavigateur,
  VIEWPORTS_MOBILES,
  gras,
  vert,
  rouge,
  jaune,
} from "./navigateur.mjs";
import { auditMiseEnPage } from "./audit-mise-en-page.mjs";
import { auditAccessibilite } from "./audit-accessibilite.mjs";
import { parcoursDemo } from "./parcours-demo.mjs";

/**
 * Vérification d'interface — ce que `npm run test` ne peut pas voir.
 *
 *   Usage : npm run verify:ui            (démarre le serveur lui-même)
 *           npm run verify:ui -- --base http://localhost:3000   (serveur déjà lancé)
 *
 *   Sortie : bilan ✓/✗ ; exit 1 dès qu'un contrôle dur échoue.
 *
 * POURQUOI CETTE SUITE EXISTE. Les tests unitaires ne mesurent aucune mise en
 * page : un tableau peut être rogné, un bouton hors écran, un contraste
 * illisible, sans qu'une seule assertion bouge. Tous les défauts d'interface
 * corrigés dans ce dépôt ont été trouvés en MESURANT dans un vrai navigateur,
 * jamais en lisant du code.
 *
 * ⚠️ NE JAMAIS lancer un build pendant que le serveur de dev tourne : `next
 * build` écrase `.next` et le serveur se met à servir des pages SANS CSS. Les
 * mesures prises dans cet état inventent des défauts (des boutons de 52 px
 * mesurés à 24). Ce script démarre et arrête son propre serveur pour cette
 * raison.
 */

const PAGES_PUBLIQUES = [
  "/",
  "/demo",
  "/login",
  "/signup",
  "/mentions-legales",
  "/cgu",
  "/confidentialite",
];

function lireArgument(nom) {
  const i = process.argv.indexOf(`--${nom}`);
  return i > -1 ? process.argv[i + 1] : null;
}

async function serveurPret(base, delaiMs = 120_000) {
  const limite = Date.now() + delaiMs;
  while (Date.now() < limite) {
    try {
      const res = await fetch(base + "/", { method: "HEAD" });
      if (res.ok || res.status < 500) return true;
    } catch {
      /* pas encore là */
    }
    await attendre(1000);
  }
  return false;
}

async function demarrerServeur() {
  const port = 4311; // port dédié : n'entre pas en conflit avec un `npm run dev`
  const base = `http://localhost:${port}`;
  console.log(jaune(`  démarrage du serveur de vérification sur ${base}…`));

  const proc = spawn("npx", ["next", "dev", "--port", String(port)], {
    stdio: "ignore",
    shell: process.platform === "win32",
  });

  if (!(await serveurPret(base))) {
    proc.kill();
    throw new Error("le serveur n'a pas démarré dans le délai imparti");
  }
  return { base, arreter: () => proc.kill() };
}

async function main() {
  console.log(gras("\nVérification d'interface — mesures dans un navigateur réel"));

  const baseFournie = lireArgument("base");
  const serveur = baseFournie ? { base: baseFournie, arreter: () => {} } : await demarrerServeur();

  const browser = await ouvrirNavigateur();
  let echecs = 0;

  try {
    echecs += await auditMiseEnPage(browser, serveur.base, PAGES_PUBLIQUES, VIEWPORTS_MOBILES);
    echecs += await auditAccessibilite(browser, serveur.base, PAGES_PUBLIQUES);
    echecs += await parcoursDemo(browser, serveur.base);
  } finally {
    await browser.close();
    serveur.arreter();
  }

  console.log("");
  if (echecs === 0) {
    console.log(gras(vert("✓ Interface vérifiée — aucun défaut mesuré.")));
    process.exit(0);
  }
  console.log(gras(rouge(`✗ ${echecs} contrôle(s) en échec.`)));
  process.exit(1);
}

main().catch((e) => {
  console.error(rouge(`\n✗ La vérification n'a pas pu aboutir : ${e.message}`));
  process.exit(1);
});
