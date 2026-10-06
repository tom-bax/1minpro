import { spawn, spawnSync, execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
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
  titre,
  info,
  ko,
} from "./navigateur.mjs";
import { ouvrirSession, socleLocalConfigure } from "./session-artisan.mjs";
import { decideEnvironnementMesure } from "./environnement.mjs";
import { auditMiseEnPage } from "./audit-mise-en-page.mjs";
import { auditAccessibilite } from "./audit-accessibilite.mjs";
import { parcoursDemo } from "./parcours-demo.mjs";
import { auditEtatsPdf } from "./audit-etats-pdf.mjs";
import { auditPoids } from "./audit-poids.mjs";
import { auditEntetes } from "./audit-entetes.mjs";
import { parcoursClient } from "./parcours-client.mjs";
import { parcoursDocuments } from "./parcours-documents.mjs";
import { parcoursFacturation } from "./parcours-facturation.mjs";
import { parcoursCatalogue } from "./parcours-catalogue.mjs";
import { parcoursInscription } from "./parcours-inscription.mjs";
import { parcoursChiffrage } from "./parcours-chiffrage.mjs";
import { decideChiffrageIA, EXPLICATIONS } from "./chiffrage-ia.mjs";

/**
 * Vérification d'interface — ce que `npm run test` ne peut pas voir.
 *
 *   Usage : npm run verify:ui                    (build isolé + serveur dédié)
 *           npm run verify:ui -- --reutiliser    (réutilise le build précédent)
 *           npm run verify:ui -- --base http://…  (serveur déjà lancé ailleurs)
 *           npm run verify:ui:prod               (la PRODUCTION, en lecture seule)
 *
 *   Sortie : bilan ✓/✗ ; exit 1 dès qu'un contrôle dur échoue.
 *
 * VISER LA PRODUCTION EST SANS DANGER, et il faut le savoir pour oser le faire :
 * tous les parcours qui ÉCRIVENT sont derrière `socleLocalConfigure()`, vrai
 * uniquement pour `127.0.0.1:54621`. Sur une base réelle il ne reste que des
 * lectures — plus la démo, qui n'écrit rien en base.
 *
 * Et il FAUT le faire. La suite est restée des mois braquée sur le seul socle
 * local, où certains défauts ne peuvent pas exister : le 2026-10-06, la
 * première exécution contre la production a trouvé en une passe une rupture
 * d'hydratation sur `/demo` — la date du devis vitrine, figée au build —
 * qu'aucune exécution locale ne POUVAIT produire, puisque le build et le
 * navigateur y tombent le même jour.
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
  // Le lien de devis PÉRIMÉ ou faux — « Devis introuvable ». C'est ce que lit
  // le client de l'artisan quand il rouvre un vieux courriel : un vrai écran,
  // vu par un vrai destinataire, à un moment où il n'insistera pas.
  "/devis/jeton-inexistant",
  // La page 404 du produit. Rendue par `not-found.tsx` sur n'importe quelle
  // adresse inconnue — une faute de frappe dans un lien partagé suffit. Elle
  // n'était mesurée par rien.
  "/adresse-qui-n-existe-pas",
];

const PAGES_MESUREES = [...PAGES_PUBLIQUES, ...PAGES_ETAT];

/**
 * Écrans AUTHENTIFIÉS — ceux où l'artisan passe sa journée.
 *
 * Ils n'avaient jamais été mesurés dans un navigateur : ils sont derrière une
 * session, et la suite n'en avait pas. Or tous les défauts d'interface corrigés
 * dans ce dépôt ont été trouvés en MESURANT — ces écrans échappaient donc au
 * seul procédé qui ait jamais rien trouvé ici.
 *
 * La fiche de devis est celle du jeu d'essai (`seed-verification.sql`), dont
 * les identifiants sont déterministes : c'est l'écran le plus dense du produit
 * (tableau de lignes, totaux, chat, actions de partage).
 */
const PAGES_APP = [
  "/app",
  "/app/devis",
  // La SECONDE page : le defaut d'origine (total plafonne a 1000, lignes
  // au-dela inatteignables) ne se voit qu'au-dela du millier. Le jeu d'essai
  // en volume (`db-local --volume`) porte la liste a 1 262 devis.
  "/app/devis?page=2",
  // La fiche de devis dans SES QUATRE STATUTS. Ils ne montrent pas la même
  // chose : la barre d'actions gagne « Facturer » sur un devis accepté, la
  // frise n'apparaît qu'une fois envoyé, et le chat disparaît dès que le devis
  // est figé. Mesurer un seul statut laissait les trois autres hors de vue —
  // or le bouton « Facturer » hors de l'écran (#127) n'existait QUE sur le
  // statut accepté. Identifiants déterministes du jeu d'essai.
  "/app/devis/33333333-3333-4333-8333-000000000004", // brouillon
  "/app/devis/33333333-3333-4333-8333-000000000005", // envoyé
  "/app/devis/33333333-3333-4333-8333-000000000002", // accepté
  "/app/devis/33333333-3333-4333-8333-000000000003", // refusé
  "/app/devis/nouveau",
  "/app/factures",
  "/app/prestations",
  "/app/profil",
  "/app/abonnement",
  "/app/demarrer",
];

function lireArgument(nom) {
  const i = process.argv.indexOf(`--${nom}`);
  return i > -1 ? process.argv[i + 1] : null;
}

/**
 * Dernières lignes d'ERREUR du serveur mesuré.
 *
 * Bornées : un flux entier noierait le bilan, et les lignes utiles sont les
 * dernières. On ne garde que ce qui ressemble à une erreur — le serveur écrit
 * aussi ses lignes de démarrage, sans intérêt ici.
 */
const JOURNAL_SERVEUR = [];
const MAX_JOURNAL = 12;

function brancherJournalServeur(proc) {
  const retenir = (flux) => {
    if (!flux) return;
    flux.setEncoding("utf8");
    let reste = "";
    flux.on("data", (bloc) => {
      const lignes = (reste + bloc).split("\n");
      reste = lignes.pop() ?? "";
      for (const l of lignes) {
        const t = l.trim();
        if (!t) continue;
        if (!/error|erreur|exception|failed|échou|401|403|429|5\d\d/i.test(t)) continue;
        JOURNAL_SERVEUR.push(t.slice(0, 300));
        if (JOURNAL_SERVEUR.length > MAX_JOURNAL) JOURNAL_SERVEUR.shift();
      }
    });
  };
  retenir(proc.stdout);
  retenir(proc.stderr);
}

/** Ce que le serveur a dit de travers, pour l'afficher à côté d'un échec. */
export function dernieresErreursServeur(combien = 3) {
  return JOURNAL_SERVEUR.slice(-combien);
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

/** `--exiger-session` : l'absence de session devient un ÉCHEC, pas une note. */
const EXIGER_SESSION = process.argv.includes("--exiger-session");

/**
 * `--avec-ia` : joue le parcours du wedge, qui APPELLE l'API Anthropic.
 *
 * Seul contrôle payant de la suite (≈ 0,04 $ le devis). Explicite, donc :
 * personne ne doit payer une facture en corrigeant une marge CSS.
 */
const AVEC_IA = process.argv.includes("--avec-ia");

/**
 * La clé Anthropic telle que la verra le serveur mesuré.
 *
 * `next start` charge `.env.local` dans SON environnement ; ce script, lui, ne
 * l'a pas. Sans cette lecture, la suite conclurait « pas de clé » alors que le
 * serveur en a une, et refuserait de jouer un contrôle parfaitement jouable.
 *
 * La valeur n'est jamais journalisée : elle ne sert qu'à `cleUtilisable()`,
 * qui ne répond que par oui ou non.
 */
function cleAnthropic() {
  if (process.env.ANTHROPIC_API_KEY) return process.env.ANTHROPIC_API_KEY;
  try {
    const brut = readFileSync(join(RACINE, ".env.local"), "utf8");
    const m = brut.match(/^ANTHROPIC_API_KEY=(.*)$/m);
    return m ? m[1].trim().replace(/^["']|["']$/g, "") : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Identifiants du socle local, lus AUTOMATIQUEMENT quand une session est exigée.
 *
 * POURQUOI CE N'EST PAS À L'APPELANT DE LES EXPORTER. Sans eux, l'application
 * mesurée lit `.env.local` — qui contient des valeurs de remplacement — et la
 * connexion échoue. Le message d'erreur accusait alors le socle local et
 * proposait de le réinitialiser : la suite désignait la mauvaise cause, sur un
 * socle parfaitement posé. Deux exécutions complètes ont été perdues dessus,
 * chacune précédée d'un build.
 *
 * `null` quand le socle ne répond pas — l'appelant tranche entre l'expliquer et
 * poursuivre sans les écrans authentifiés.
 */
function identifiantsSocleLocal() {
  try {
    const brut = execFileSync("node", ["scripts/db-local.mjs", "--identifiants"], {
      encoding: "utf8",
      cwd: RACINE,
      stdio: ["ignore", "pipe", "ignore"],
    });
    const lu = Object.fromEntries(
      brut
        .split(String.fromCharCode(10))
        .map((l) => l.trim())
        .filter((l) => /^[A-Z_]+=/.test(l))
        .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)])
    );
    return lu.NEXT_PUBLIC_SUPABASE_URL ? lu : null;
  } catch {
    return null;
  }
}

/** Ce que verra le serveur mesuré — la règle vit dans `environnement.mjs`, testée. */
function environnementMesure() {
  return decideEnvironnementMesure({
    exigerSession: EXIGER_SESSION,
    heritees: {
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://placeholder.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "placeholder-anon-key",
      SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "placeholder-service-key",
    },
    locaux: identifiantsSocleLocal(),
  });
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
  ...environnementMesure(),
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
  // `pipe` plutôt que `ignore` : le produit ne montre à l'artisan que des
  // messages sans jargon — « Réessaie dans un instant » — et la RAISON reste
  // côté serveur. En jetant sa sortie, la suite laissait chercher à l'aveugle
  // une clé refusée, un quota épuisé ou une variable manquante. On garde les
  // dernières lignes d'erreur, pas tout le flux : de quoi nommer la cause.
  const proc = spawn("npx", ["next", "start", "--port", String(port)], {
    stdio: ["ignore", "pipe", "pipe"],
    shell: process.platform === "win32",
    env: ENV_VERIF,
  });
  brancherJournalServeur(proc);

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

let ecransAppCouverts = false;
/** Vrai seulement si le chiffrage IA a RÉELLEMENT été mesuré. */
let chiffrageCouvert = false;

/**
 * Joue le parcours du wedge — ou dit précisément pourquoi il ne l'est pas.
 *
 * Trois issues, et aucune n'est muette : mesuré, non demandé (gratuit, avec la
 * commande pour le lancer), demandé sans clé (ÉCHEC — on ne rend pas vert un
 * contrôle qu'on n'a pas fait alors qu'on l'a réclamé).
 */
async function mesurerChiffrage(browser, base, session) {
  const decision = decideChiffrageIA({ demande: AVEC_IA, cle: cleAnthropic() });
  if (decision === "mesure") {
    const echecs = await parcoursChiffrage(browser, base, session, SOCLE);
    chiffrageCouvert = echecs === 0;
    return echecs;
  }

  titre("Parcours du wedge — le devis reprend-il TES prix ?");
  const [premiere, ...suite] = EXPLICATIONS[decision];
  if (decision === "cle_absente") {
    ko(premiere);
    suite.forEach((l) => console.log(l));
    return 1;
  }
  info(premiere);
  suite.forEach((l) => console.log(l));
  return 0;
}

/**
 * Mesure les écrans `/app/**` avec une vraie session, quand c'est possible.
 *
 * Deux comportements, et aucun n'est silencieux :
 *  • socle local présent → on ouvre une session et on mesure ;
 *  • sinon → on l'ÉCRIT, avec la commande exacte pour l'activer. Un contrôle
 *    qu'on saute sans le dire finit par passer pour un contrôle qui passe.
 */
async function mesurerEcransApp(browser, base, ajouterEchecs) {
  if (!socleLocalConfigure(ENV_VERIF.NEXT_PUBLIC_SUPABASE_URL) && !EXIGER_SESSION) {
    titre("Écrans authentifiés (/app) — NON MESURÉS");
    info("aucun socle local détecté : ces écrans ne sont pas couverts par cette exécution");
    console.log("      Pour les mesurer :  npx supabase start");
    console.log("                          node scripts/db-local.mjs --reinitialiser");
    console.log("                          npm run verify:ui:app");
    return false;
  }

  let session;
  try {
    session = await ouvrirSession(browser, base);
  } catch (e) {
    titre("Écrans authentifiés (/app)");
    ko("session impossible à ouvrir — ces écrans restent non mesurés");
    console.log(`      ${e.message}`);
    if (EXIGER_SESSION) ajouterEchecs(1);
    return false;
  }

  ajouterEchecs(
    await auditMiseEnPage(browser, base, PAGES_APP, VIEWPORTS_MOBILES, {
      session,
      titre: "Mise en page des écrans authentifiés (/app)",
    })
  );
  ajouterEchecs(
    await auditAccessibilite(browser, base, PAGES_APP, {
      session,
      titre: "Accessibilité des écrans authentifiés (/app)",
    })
  );
  // Mesuré APRÈS les écrans, et pour cause : la mise en page et
  // l'accessibilité ne savent regarder QUE des écrans. Le PDF de facture, lui,
  // ne sortait pas du tout — et aucun de ces deux contrôles ne pouvait le voir.
  ajouterEchecs(await parcoursDocuments(browser, base, session, lireUneFacture));
  ajouterEchecs(
    await parcoursFacturation(browser, base, session, lireDevisFacturable, lireFacturesDuDevis)
  );
  ajouterEchecs(
    await parcoursCatalogue(browser, base, session, lirePrestationParNom, supprimerPrestationParNom)
  );
  ajouterEchecs(await mesurerChiffrage(browser, base, session));
  return true;
}

/**
 * Refuse de mesurer un environnement incoherent — quatrieme auto-protection.
 *
 * Constate a ses depens : avec une URL Supabase REELLE mais une cle
 * `SUPABASE_SERVICE_ROLE_KEY` vide, les routes PDF levent une erreur de
 * validation d'environnement AVANT d'atteindre leur gestionnaire, et repondent
 * `500` avec un corps VIDE. La suite a alors rendu huit echecs qui decrivaient
 * un defaut du produit inexistant.
 *
 * Avec des valeurs de remplacement partout, ces routes empruntent au contraire
 * un chemin gere et rendent bien leur page de marque. Les deux situations
 * coherentes se mesurent ; c'est le MELANGE des deux qui ment.
 */
function verifierEnvironnement() {
  const url = ENV_VERIF.NEXT_PUBLIC_SUPABASE_URL;
  const service = ENV_VERIF.SUPABASE_SERVICE_ROLE_KEY;
  const anon = ENV_VERIF.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const factice = (v) => !v || v.includes("placeholder");

  if (!factice(url) && (factice(service) || factice(anon))) {
    const manquante = factice(service)
      ? "SUPABASE_SERVICE_ROLE_KEY"
      : "NEXT_PUBLIC_SUPABASE_ANON_KEY";
    throw new Error(
      [
        "environnement incoherent : NEXT_PUBLIC_SUPABASE_URL designe une vraie base,",
        "      mais " + manquante + " est absente.",
        "      Les routes PDF repondraient 500 avec un corps vide, et la mesure",
        "      decrirait un defaut du produit qui n'existe pas.",
        "      Pour le socle local :  node scripts/db-local.mjs --identifiants",
      ].join(String.fromCharCode(10))
    );
  }
}

/**
 * Lit un devis par son jeton de partage, avec la clé `service_role` du socle.
 *
 * Sert de témoin au parcours client : l'écran peut annoncer « accepté » sans
 * que rien n'ait été écrit — c'est exactement le défaut que ce dépôt corrige
 * partout ailleurs. On regarde donc la base, pas l'écran.
 */
async function lireDevisParJeton(jeton) {
  const url = ENV_VERIF.NEXT_PUBLIC_SUPABASE_URL;
  const cle = ENV_VERIF.SUPABASE_SERVICE_ROLE_KEY;
  const champs = "numero,statut,signature_client,accepte_le";
  try {
    const res = await fetch(
      `${url}/rest/v1/devis?share_token=eq.${encodeURIComponent(jeton)}&select=${champs}`,
      { headers: { apikey: cle, Authorization: `Bearer ${cle}` } }
    );
    if (!res.ok) return null;
    const [ligne] = await res.json();
    if (!ligne) return null;
    return {
      numero: ligne.numero,
      statut: ligne.statut,
      signature: ligne.signature_client,
      accepte_le: ligne.accepte_le,
    };
  } catch {
    return null;
  }
}

/**
 * Rend UNE facture du socle, pour aller en demander le PDF.
 *
 * Le seed ne fixe pas d'identifiant de facture (contrairement aux devis) : on
 * la découvre donc, plutôt que d'en inventer un. Renvoyer `null` en cas
 * d'échec, et non lever, laisse l'appelant DIRE que le contrôle n'a pas eu
 * lieu ; c'est toute la différence entre un contrôle sauté et un contrôle vert.
 */
async function lireUneFacture() {
  const url = ENV_VERIF.NEXT_PUBLIC_SUPABASE_URL;
  const cle = ENV_VERIF.SUPABASE_SERVICE_ROLE_KEY;
  try {
    const res = await fetch(`${url}/rest/v1/factures?select=id,numero&order=numero&limit=1`, {
      headers: { apikey: cle, Authorization: `Bearer ${cle}` },
    });
    if (!res.ok) return null;
    const [ligne] = await res.json();
    return ligne ?? null;
  } catch {
    return null;
  }
}

/** Requête au socle avec la clé `service_role`. `null` = illisible, jamais « vide ». */
async function lireSocle(chemin) {
  const url = ENV_VERIF.NEXT_PUBLIC_SUPABASE_URL;
  const cle = ENV_VERIF.SUPABASE_SERVICE_ROLE_KEY;
  try {
    const res = await fetch(`${url}/rest/v1/${chemin}`, {
      headers: { apikey: cle, Authorization: `Bearer ${cle}` },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * La trace laissée dans `agent_runs` par la décision du client.
 *
 * Sert à vérifier que le sort de la notification envoyée à l'artisan est
 * ÉCRIT. Avant, `error_message` restait vide que le message soit parti ou non :
 * un artisan jamais prévenu que son client venait d'accepter était
 * indiagnostiquable — or c'est ce message qui déclenche la facturation.
 */
async function lireTraceDecision(jeton) {
  const devis = await lireSocle(`devis?share_token=eq.${encodeURIComponent(jeton)}&select=id`);
  const id = devis?.[0]?.id;
  if (!id) return null;
  const runs = await lireSocle(
    `agent_runs?devis_id=eq.${id}&mode=like.client_*&select=mode,status,error_message&order=created_at.desc&limit=1`
  );
  return runs?.[0] ?? null;
}

/** Le profil d'un artisan, par l'adresse de son compte. `null` si absent. */
async function lireProfilParCourriel(courriel) {
  const lignes = await lireSocle(
    `profiles?email_pro=eq.${encodeURIComponent(courriel)}&select=id,email_pro`
  );
  return lignes?.[0] ?? null;
}

/**
 * Retire le compte créé par le parcours d'inscription.
 *
 * On supprime l'utilisateur `auth`, pas la ligne `profiles` : celle-ci part en
 * cascade (`references auth.users(id) on delete cascade`). Supprimer le profil
 * seul laisserait un compte orphelin, et l'adresse resterait prise — le
 * parcours ne pourrait plus se rejouer sur la même adresse.
 */
async function supprimerCompteParCourriel(courriel) {
  const url = ENV_VERIF.NEXT_PUBLIC_SUPABASE_URL;
  const cle = ENV_VERIF.SUPABASE_SERVICE_ROLE_KEY;
  const entetes = { apikey: cle, Authorization: `Bearer ${cle}` };
  try {
    const profil = await lireProfilParCourriel(courriel);
    if (!profil) return true; // rien à nettoyer
    const res = await fetch(`${url}/auth/v1/admin/users/${profil.id}`, {
      method: "DELETE",
      headers: entetes,
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Retire la prestation écrite par le parcours. `false` si le nettoyage échoue. */
async function supprimerPrestationParNom(nom) {
  const url = ENV_VERIF.NEXT_PUBLIC_SUPABASE_URL;
  const cle = ENV_VERIF.SUPABASE_SERVICE_ROLE_KEY;
  try {
    const res = await fetch(
      `${url}/rest/v1/prestations_catalogue?nom=eq.${encodeURIComponent(nom)}`,
      { method: "DELETE", headers: { apikey: cle, Authorization: `Bearer ${cle}` } }
    );
    return res.ok;
  } catch {
    return false;
  }
}

/** Écriture au socle avec la clé `service_role`. `null` si l'écriture échoue. */
async function ecrireSocle(chemin, corps, methode = "POST") {
  const url = ENV_VERIF.NEXT_PUBLIC_SUPABASE_URL;
  const cle = ENV_VERIF.SUPABASE_SERVICE_ROLE_KEY;
  try {
    const res = await fetch(`${url}/rest/v1/${chemin}`, {
      method: methode,
      headers: {
        apikey: cle,
        Authorization: `Bearer ${cle}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: corps ? JSON.stringify(corps) : undefined,
    });
    if (!res.ok) return null;
    const lu = await res.json().catch(() => null);
    return Array.isArray(lu) ? (lu[0] ?? null) : lu;
  } catch {
    return null;
  }
}

/**
 * Tout ce dont le parcours du wedge a besoin du socle, en un seul objet.
 *
 * Regroupé plutôt que passé en cinq arguments : la signature du parcours reste
 * lisible, et l'ajout d'un accès ne demande pas de retoucher l'appel.
 */
const SOCLE = {
  /** Pose une prestation au catalogue de l'artisan de vérification. */
  async creerPrestation({ nom, unite, prix_mo_unitaire_ht }) {
    const artisan = await lireSocle(
      `profiles?email_pro=eq.${encodeURIComponent("verification@1minpro.test")}&select=id`
    );
    const id = artisan?.[0]?.id;
    if (!id) return null;
    return ecrireSocle("prestations_catalogue", {
      artisan_id: id,
      nom,
      unite,
      prix_mo_unitaire_ht,
      actif: true,
      materiaux_associes: [],
    });
  },
  async lireDevis(devisId) {
    const lignes = await lireSocle(`devis?id=eq.${devisId}&select=id,numero,contenu`);
    return lignes?.[0] ?? null;
  },
  async supprimerDevis(devisId) {
    const url = ENV_VERIF.NEXT_PUBLIC_SUPABASE_URL;
    const cle = ENV_VERIF.SUPABASE_SERVICE_ROLE_KEY;
    try {
      const res = await fetch(`${url}/rest/v1/devis?id=eq.${devisId}`, {
        method: "DELETE",
        headers: { apikey: cle, Authorization: `Bearer ${cle}` },
      });
      return res.ok;
    } catch {
      return false;
    }
  },
  supprimerPrestation: (nom) => supprimerPrestationParNom(nom),
};

/** Une prestation du catalogue, par son nom exact. `null` si absente ou illisible. */
async function lirePrestationParNom(nom) {
  const lignes = await lireSocle(
    `prestations_catalogue?nom=eq.${encodeURIComponent(nom)}&select=id,nom,prix_mo_unitaire_ht,actif`
  );
  return lignes?.[0] ?? null;
}

/** Les factures d'un devis. `null` si la lecture échoue — pas un tableau vide. */
async function lireFacturesDuDevis(devisId) {
  return lireSocle(`factures?devis_id=eq.${devisId}&select=id,numero,type,statut,total_ttc`);
}

/**
 * Un devis accepté sur lequel une facture peut encore être émise.
 *
 * Choisi À L'EXÉCUTION plutôt que codé en dur : le parcours ÉCRIT une facture,
 * donc le devis qui convenait au premier passage ne convient plus au second.
 * Un identifiant figé aurait rendu le contrôle rouge dès la deuxième fois — et
 * un contrôle rouge sans défaut finit par être ignoré.
 */
async function lireDevisFacturable() {
  const devis = await lireSocle("devis?statut=eq.accepte&select=id,numero&order=numero");
  if (!devis) return null;
  for (const d of devis) {
    const factures = await lireFacturesDuDevis(d.id);
    if (factures && factures.length === 0) return d;
  }
  return null;
}

/** Le serveur mesuré répond-il encore ? Une panne réseau vaut « non ». */
async function repondEncore(base) {
  try {
    const res = await fetch(base + "/", { method: "HEAD" });
    return res.status < 500;
  } catch {
    return false;
  }
}

async function main() {
  console.log(gras("\nVérification d'interface — mesures dans un navigateur réel"));

  verifierEnvironnement();

  // Refuse TOUT DE SUITE une preuve qu'on ne pourra pas produire.
  //
  // Le drapeau `--avec-ia` demande un contrôle qui coûte de l'argent ; sans clé
  // utilisable, il échouera de toute façon. L'annoncer ici plutôt qu'à la fin
  // épargne un build de vérification et une exécution complète du navigateur —
  // soit plusieurs minutes pour apprendre une chose connue dès la première.
  if (decideChiffrageIA({ demande: AVEC_IA, cle: cleAnthropic() }) === "cle_absente") {
    console.log("");
    const [premiere, ...suite] = EXPLICATIONS.cle_absente;
    console.log(gras(rouge(`✗ ${premiere}`)));
    suite.forEach((l) => console.log(l));
    process.exit(1);
  }

  const baseFournie = lireArgument("base");
  const serveur = baseFournie ? { base: baseFournie, arreter: () => {} } : await demarrerServeur();

  const browser = await ouvrirNavigateur();
  let echecs = 0;
  let serveurVivant = true;

  try {
    echecs += await auditMiseEnPage(browser, serveur.base, PAGES_MESUREES, VIEWPORTS_MOBILES);
    echecs += await auditAccessibilite(browser, serveur.base, PAGES_MESUREES);
    echecs += await auditEntetes(serveur.base);
    echecs += await auditEtatsPdf(serveur.base);
    echecs += await auditPoids(browser, serveur.base);
    echecs += await parcoursDemo(browser, serveur.base);
    // Le parcours du client final ÉCRIT en base : il n'a de sens que sur le
    // socle local. Sur une base réelle, il signerait un vrai devis.
    if (socleLocalConfigure(ENV_VERIF.NEXT_PUBLIC_SUPABASE_URL)) {
      // Le devis PARTAGÉ, mesuré comme une vraie page.
      //
      // C'est la seule page qu'un inconnu voit jamais — le client de l'artisan,
      // sur son téléphone, au moment de s'engager. Elle échappait pourtant aux
      // audits de mise en page et d'accessibilité : ils ne mesurent que des
      // pages atteignables SANS socle, et celle-ci demande un jeton réel. Le
      // parcours client l'ouvre, mais pour signer, pas pour la mesurer.
      //
      // Jeton du seed i = 5, au statut « envoyé » : c'est l'état le plus riche
      // (montant, boutons accepter/refuser, signature). Et il n'est pas celui
      // que le parcours client consomme, donc la mesure est rejouable.
      // Le lien EXPIRÉ vient avec : c'est un état que le client rencontre pour
      // de vrai — il rouvre un vieux courriel — et l'écran doit lui donner une
      // suite (« contactez votre artisan »), pas seulement un constat.
      const PARTAGE = ["/devis/jeton-de-verification-5", "/devis/jeton-expire"];
      echecs += await auditMiseEnPage(browser, serveur.base, PARTAGE, VIEWPORTS_MOBILES, {
        titre: "Mise en page du devis partagé (ce que voit le client)",
      });
      echecs += await auditAccessibilite(browser, serveur.base, PARTAGE, {
        titre: "Accessibilité du devis partagé (ce que voit le client)",
      });

      // `envoiConfigure` : ce que voit le SERVEUR mesuré, pas le shell. Sans
      // clé Resend, l'artisan n'est pas prévenu — et la trace doit le dire.
      // Ne demande aucune session : il en CRÉE une. Mais il écrit en base,
      // donc il n a de sens que sur le socle local.
      echecs += await parcoursInscription(
        browser,
        serveur.base,
        lireProfilParCourriel,
        supprimerCompteParCourriel
      );
      echecs += await parcoursClient(
        browser,
        serveur.base,
        lireDevisParJeton,
        lireTraceDecision,
        Boolean(ENV_VERIF.RESEND_API_KEY)
      );
    }
    ecransAppCouverts = await mesurerEcransApp(browser, serveur.base, (n) => (echecs += n));

    // Le serveur mesuré a-t-il tenu jusqu'au bout ?
    //
    // Constaté : il s'est arrêté en pleine mesure, et la suite a rendu VINGT
    // échecs — tous `ERR_CONNECTION_REFUSED`, tous indiscernables d'un défaut
    // du produit pour qui lit le bilan. On a cherché du côté des pages, et il
    // n'y avait rien à y trouver.
    //
    // Le contrôle coûte une requête et change ce que le bilan raconte. Il est
    // fait AVANT l'arrêt volontaire du serveur, sinon il conclurait toujours
    // à sa mort.
    if (echecs > 0) serveurVivant = await repondEncore(serveur.base);
  } finally {
    await browser.close();
    serveur.arreter();
  }

  console.log("");
  if (echecs > 0 && !serveurVivant) {
    console.log(
      gras(rouge("✗ Le serveur de vérification s'est arrêté en cours de route."))
    );
    console.log(
      `      Les ${echecs} échec(s) ci-dessus n'en sont pas : ils décrivent tous la même`
    );
    console.log("      absence de serveur. Relancer la vérification avant de conclure quoi");
    console.log("      que ce soit sur le produit.");
    process.exit(1);
  }
  if (echecs === 0) {
    // Le bilan ne doit JAMAIS laisser croire à une couverture qu'on n'a pas.
    const portee =
      (ecransAppCouverts
        ? "pages publiques ET écrans authentifiés"
        : "pages publiques SEULEMENT — écrans authentifiés non couverts") +
      // Le chiffrage est LA promesse du produit. Un bilan vert qui ne le dit
      // pas laisserait croire qu'elle a été vérifiée alors qu'elle coûte de
      // l'argent et n'est jouée que sur demande.
      (chiffrageCouvert ? ", chiffrage IA COMPRIS" : ", chiffrage IA non mesuré");
    console.log(gras(vert(`✓ Interface vérifiée — aucun défaut mesuré (${portee}).`)));
    process.exit(0);
  }
  console.log(gras(rouge(`✗ ${echecs} contrôle(s) en échec.`)));
  // Le produit ne montre à l'artisan aucun détail technique — c'est voulu.
  // Mais celui qui DIAGNOSTIQUE en a besoin : sans ces lignes, une clé refusée
  // ou un quota épuisé se lisent tous les deux « Réessaie dans un instant ».
  const cotesServeur = dernieresErreursServeur();
  if (cotesServeur.length) {
    console.log(jaune("\n  Ce que le serveur a dit de son côté :"));
    cotesServeur.forEach((l) => console.log(`      ${l}`));
  }
  process.exit(1);
}

main().catch((e) => {
  console.error(rouge(`\n✗ La vérification n'a pas pu aboutir : ${e.message}`));
  process.exit(1);
});
