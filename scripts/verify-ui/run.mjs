import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as attendre } from "node:timers/promises";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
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
import { auditEtatsPdf } from "./audit-etats-pdf.mjs";
import { auditPoids } from "./audit-poids.mjs";
import { auditEntetes } from "./audit-entetes.mjs";

/**
 * Vérification d'interface — ce que `npm run test` ne peut pas voir.
 *
 *   Usage : npm run verify:ui                    (build isolé + serveur dédié)
 *           npm run verify:ui -- --reutiliser    (réutilise le build précédent)
 *           npm run verify:ui -- --base http://…  (serveur déjà lancé ailleurs)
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

/**
 * Pages d'ÉCHEC des routes PDF — mesurées comme les autres.
 *
 * Ces routes sont ouvertes par un lien du navigateur : quand elles refusent de
 * produire le document, ce qu'elles rendent s'affiche en plein écran. Ce sont
 * donc de vraies pages, avec un vrai risque de débordement — d'autant qu'elles
 * sont AUTONOMES : elles n'héritent d'aucune remise à zéro du site, et l'une
 * d'elles a déjà débordé de 10 px à 375 px faute de `box-sizing: border-box`.
 *
 * Aucune session ici : la route rend donc exactement la page qu'un artisan
 * verrait après expiration. Un jeton inexistant rend celle destinée au client
 * de l'artisan. Deux variantes réelles, sans rien simuler.
 */
const PAGES_ETAT = [
  "/api/pdf/00000000-0000-0000-0000-000000000000",
  "/api/public/devis/jeton-inexistant/pdf",
];

const PAGES_MESUREES = [...PAGES_PUBLIQUES, ...PAGES_ETAT];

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

/**
 * Environnement du serveur de vérification.
 *
 * `NEXT_DIST_DIR` lui donne son PROPRE répertoire de build (cf. next.config) :
 * sans ça, il partage `.next` avec le `npm run dev` du développeur et avec
 * `npm run build`, et le perdant sert des pages SANS CSS. Les mesures prises
 * dans cet état inventent des défauts — c'est exactement le piège qui a produit
 * de faux diagnostics pendant la mise au point, et dans lequel cette suite est
 * elle-même tombée à sa première exécution.
 *
 * Les valeurs factices reproduisent celles de la CI : le build ne fait aucun
 * appel réseau, mais Next et Supabase lisent ces variables au chargement.
 */
const ENV_VERIF = {
  ...process.env,
  NEXT_DIST_DIR: ".next-verify",
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://placeholder.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "placeholder-anon-key",
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "placeholder-service-key",
};

function lancer(args, etiquette) {
  return new Promise((resolve, reject) => {
    const p = spawn("npx", args, {
      stdio: "ignore",
      shell: process.platform === "win32",
      env: ENV_VERIF,
    });
    p.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`${etiquette} a échoué (code ${code})`))
    );
    p.on("error", reject);
  });
}

async function demarrerServeur() {
  const port = 4311; // port dédié : n'entre pas en conflit avec un `npm run dev`
  const base = `http://localhost:${port}`;

  // On mesure la SORTIE DE PRODUCTION, pas le serveur de développement.
  //
  // Deux raisons, toutes deux vérifiées à leurs dépens : le rechargement à
  // chaud détruit le contexte d'exécution en pleine mesure quand deux serveurs
  // de dev coexistent, et surtout ce que voit l'artisan est le build, pas la
  // compilation à la volée. `next start` n'a ni watcher ni HMR : déterministe.
  if (!process.argv.includes("--reutiliser")) {
    console.log(jaune("  build de vérification (isolé dans .next-verify)…"));
    await lancer(["next", "build"], "le build de vérification");
  }

  // Contrôle non négociable : si l'isolation n'a pas pris, le serveur servirait
  // le build principal — voire des pages sans CSS — et TOUTES les mesures qui
  // suivent seraient fausses sans le dire. Une suite de vérification qui se
  // trompe en silence est pire que pas de suite du tout.
  if (!existsSync(join(RACINE, ".next-verify", "BUILD_ID"))) {
    throw new Error(
      "l'isolation du build a échoué : .next-verify/BUILD_ID est absent.\n" +
        "      Sans elle, les mesures porteraient sur un build partagé et seraient fausses."
    );
  }

  // Le port doit être LIBRE. Un serveur resté d'un essai précédent répondrait
  // à la place du nôtre : le démarrage échouerait silencieusement, et on
  // mesurerait un build étranger en croyant mesurer le sien. C'est arrivé.
  if (await portOccupe(base)) {
    throw new Error(
      `le port ${port} est déjà occupé.\n` +
        "      Un serveur d'un essai précédent y répond peut-être : les mesures\n" +
        "      porteraient alors sur un autre build. Ferme-le et relance."
    );
  }

  console.log(jaune(`  démarrage du serveur sur ${base}…`));
  const proc = spawn("npx", ["next", "start", "--port", String(port)], {
    stdio: "ignore",
    shell: process.platform === "win32",
    env: ENV_VERIF,
  });

  if (!(await serveurPret(base))) {
    proc.kill();
    throw new Error("le serveur n'a pas démarré dans le délai imparti");
  }

  await verifierQueCEstNotreBuild(base, proc);
  return { base, arreter: () => arreterProcessus(proc) };
}

/**
 * Arrêt de l'arbre de processus.
 *
 * Sur Windows, `spawn(..., { shell: true })` lance `cmd.exe` qui lance `npx`
 * qui lance `next start` : `proc.kill()` ne tue que le premier maillon, et le
 * serveur SURVIT. Il squatte alors le port, et l'exécution suivante mesure ce
 * serveur fantôme au lieu du sien — c'est exactement ce qui a produit des
 * dizaines de faux défauts pendant la mise au point de cette suite.
 */
function arreterProcessus(proc) {
  if (!proc.pid) return;
  if (process.platform === "win32") {
    // spawnSync : `process.exit` suit immédiatement, un spawn asynchrone
    // n'aurait pas le temps de s'exécuter et le serveur survivrait quand même.
    spawnSync("taskkill", ["/pid", String(proc.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    proc.kill("SIGTERM");
  }
}

async function portOccupe(base) {
  try {
    await fetch(base + "/", { method: "HEAD", signal: AbortSignal.timeout(2000) });
    return true;
  } catch {
    return false;
  }
}

/**
 * Confirme que le serveur joint sert bien LE build qu'on vient de produire.
 *
 * Sans ce contrôle, la suite peut mesurer un serveur étranger et rendre un
 * verdict sur des pages qui ne sont pas celles du dépôt — en l'occurrence des
 * pages sans CSS, donc des dizaines de faux défauts. Une feuille de style
 * référencée par le HTML doit exister dans notre répertoire de build.
 */
async function verifierQueCEstNotreBuild(base, proc) {
  const html = await (await fetch(base + "/")).text();
  const feuilles = html.match(/\/_next\/static\/css\/[^"]+\.css/g) ?? [];

  if (feuilles.length === 0) {
    proc.kill();
    throw new Error("la page servie ne référence aucune feuille de style — build incomplet ?");
  }

  const nom = feuilles[0].split("/").pop();
  if (!existsSync(join(RACINE, ".next-verify", "static", "css", nom))) {
    proc.kill();
    throw new Error(
      `le serveur ne sert pas notre build : ${nom} est absent de .next-verify.\n` +
        "      Un autre serveur répond sur ce port — les mesures seraient fausses."
    );
  }
}

async function main() {
  console.log(gras("\nVérification d'interface — mesures dans un navigateur réel"));

  const baseFournie = lireArgument("base");
  const serveur = baseFournie ? { base: baseFournie, arreter: () => {} } : await demarrerServeur();

  const browser = await ouvrirNavigateur();
  let echecs = 0;

  try {
    echecs += await auditMiseEnPage(browser, serveur.base, PAGES_MESUREES, VIEWPORTS_MOBILES);
    echecs += await auditAccessibilite(browser, serveur.base, PAGES_MESUREES);
    echecs += await auditEntetes(serveur.base);
    echecs += await auditEtatsPdf(serveur.base);
    echecs += await auditPoids(browser, serveur.base);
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
