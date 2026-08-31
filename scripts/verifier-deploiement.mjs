import { execFileSync } from "node:child_process";
import { setTimeout as attendre } from "node:timers/promises";
import { verdictDeploiement, messageReparation, ETATS } from "./deploiement/verdict.mjs";

/**
 * La production sert-elle bien ce qui est sur `master` ?
 *
 *   Usage : npm run verify:deploy                  (attend jusqu'à 5 min)
 *           npm run verify:deploy -- --vite        (une seule vérification)
 *           npm run verify:deploy -- --ref <ref>   (autre branche ou commit)
 *
 *   Sortie : exit 0 si la production est à jour, 1 sinon.
 *
 * POURQUOI CE SCRIPT EXISTE. Le 2 août 2026, le merge d'une PR n'a déclenché
 * aucun déploiement de production. Aucune erreur, aucun build rouge, aucune
 * alerte : la PR était fermée, la branche supprimée, `master` à jour, et le
 * correctif nulle part. Une panne qui ne se manifeste que par une ABSENCE ne
 * sera jamais remarquée à l'œil — il faut aller la chercher.
 *
 * Sa place est APRÈS un merge, là où `npm run preflight` ne peut rien voir :
 * celui-ci tourne avant le push, quand le déploiement n'existe pas encore.
 */

const ATTENTE_MAX_MS = 5 * 60_000;
const INTERVALLE_MS = 15_000;

const gras = (s) => `\x1b[1m${s}\x1b[0m`;
const vert = (s) => `\x1b[32m${s}\x1b[0m`;
const rouge = (s) => `\x1b[31m${s}\x1b[0m`;
const jaune = (s) => `\x1b[33m${s}\x1b[0m`;

/** Appelle `gh` et rend du JSON. Aucun jeton manipulé : `gh` s'authentifie seul. */
function gh(chemin) {
  const brut = execFileSync("gh", ["api", chemin], {
    encoding: "utf8",
    maxBuffer: 8 * 1024 * 1024,
    shell: process.platform === "win32",
  });
  return JSON.parse(brut);
}

/** `nameWithOwner` plutôt qu'une constante : reste juste si le dépôt est renommé. */
function depot() {
  const brut = execFileSync("gh", ["repo", "view", "--json", "nameWithOwner"], {
    encoding: "utf8",
    shell: process.platform === "win32",
  });
  return JSON.parse(brut).nameWithOwner;
}

function verifier(repo, ref) {
  const shaMaster = gh(`repos/${repo}/commits/${encodeURIComponent(ref)}`).sha;
  const deployments = gh(`repos/${repo}/deployments?per_page=30`);
  // Les statuts ne sont lus QUE pour le déploiement retenu : une requête par
  // déploiement listé serait inutilement bavarde envers l'API.
  const statutDe = (id) =>
    gh(`repos/${repo}/deployments/${id}/statuses?per_page=1`)[0]?.state ?? null;
  return verdictDeploiement({ shaMaster, deployments, statutDe });
}

async function main() {
  const uneFois = process.argv.includes("--vite");
  // `--ref` sert autant à vérifier une autre branche qu'à exercer le chemin
  // d'échec de ce script sur un commit dont on SAIT qu'il n'a pas été déployé.
  const i = process.argv.indexOf("--ref");
  const ref = i > -1 ? process.argv[i + 1] : "master";
  const repo = depot();
  console.log(gras(`\nVérification du déploiement — ${repo} @ ${ref}`));

  const limite = Date.now() + (uneFois ? 0 : ATTENTE_MAX_MS);
  let dernier;

  for (;;) {
    dernier = verifier(repo, ref);

    if (dernier.etat === ETATS.A_JOUR) {
      console.log(`  ${vert("✓")} ${dernier.detail}\n`);
      process.exit(0);
    }
    if (dernier.etat === ETATS.ECHOUE) break; // réessayer ne le réparera pas
    if (Date.now() >= limite) break;

    console.log(jaune(`  … ${dernier.detail} — nouvel essai dans ${INTERVALLE_MS / 1000} s`));
    await attendre(INTERVALLE_MS);
  }

  console.log(`  ${rouge("✗")} ${dernier.detail}`);
  const geste = messageReparation(dernier.etat);
  if (geste) {
    console.log("");
    for (const ligne of geste.split("\n")) console.log("  " + ligne);
    console.log("");
  }
  process.exit(1);
}

main().catch((e) => {
  console.error(rouge(`\n✗ Vérification impossible : ${e.message.split("\n")[0]}`));
  console.error("  (ce contrôle a besoin de `gh` authentifié — `gh auth status`)\n");
  process.exit(1);
});
