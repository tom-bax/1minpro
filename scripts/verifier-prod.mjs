import { lookup } from "node:dns/promises";
import {
  verdictDependance,
  verdictFuiteAnon,
  agregerFuites,
  TABLES_SENSIBLES,
  SANTE,
} from "./prod/verdict-sante.mjs";

/**
 * La production est-elle réellement utilisable ?
 *
 *   Usage : npm run verify:prod
 *           npm run verify:prod -- --site https://…   (autre déploiement)
 *
 *   Sortie : exit 0 si le produit est utilisable, 1 sinon.
 *
 * POURQUOI CE CONTRÔLE EXISTE. Le 2026-08-25, le site répondait 200 sur toutes
 * ses pages, le déploiement était READY et les erreurs runtime à zéro — et le
 * produit était **inutilisable** : la base servie par le bundle n'existait plus.
 * Aucune connexion possible, aucun devis lisible.
 *
 * Rien ne l'aurait dit. Les pages se rendent, et les pannes de lecture sont
 * traduites en messages rassurants (« Devis momentanément indisponible ») : ce
 * soin, ailleurs une qualité, rend ici la panne invisible. Le produit a l'air
 * poli plutôt que cassé.
 *
 * On interroge donc ce que le NAVIGATEUR utilise — l'URL est extraite du bundle
 * public — et non ce que la configuration prétend.
 */

const SITE_DEFAUT = "https://1minpro.com";

const gras = (s) => `\x1b[1m${s}\x1b[0m`;
const vert = (s) => `\x1b[32m${s}\x1b[0m`;
const rouge = (s) => `\x1b[31m${s}\x1b[0m`;
const jaune = (s) => `\x1b[33m${s}\x1b[0m`;

async function texte(url) {
  const res = await fetch(url, { redirect: "follow" });
  return res.ok ? res.text() : "";
}

/** Extrait l'URL Supabase du bundle SERVI, seule source qui dise la vérité. */
async function urlSupabaseServie(site) {
  const html = await texte(site + "/login");
  const chunks = [...html.matchAll(/\/_next\/static\/chunks\/[^"']+\.js/g)].map((m) => m[0]);
  for (const chemin of [...new Set(chunks)]) {
    const corps = await texte(site + chemin);
    const trouve = corps.match(/https:\/\/[a-z0-9]{15,}\.supabase\.co/);
    if (trouve) return trouve[0];
  }
  return null;
}

/**
 * Les deux formats de clé publique. Il faut LES DEUX.
 *
 * Supabase a migré : l'ancienne clé `anon` est un JWT (`eyJ…`), la nouvelle
 * « publishable » n'en est pas un (`sb_publishable_…`). Ce script ne cherchait
 * que des JWT.
 *
 * Constaté le 2026-09-06 : la production sert une clé `sb_publishable_`. La clé
 * restait donc introuvable et **le contrôle de fuite RLS ne s'exécutait plus**.
 * Il le DISAIT — « fuite non vérifiable » — et c'est ce qui a permis de s'en
 * apercevoir. Mais un contrôle de sécurité qui ne s'exécute pas ne protège
 * personne. Même bascule que `src/lib/supabase/noms-de-cles.ts`.
 */
const FORMATS_CLE_PUBLIQUE = [
  /sb_publishable_[A-Za-z0-9_-]{10,}/,
  /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/,
];

/** La clé publique est PUBLIQUE par conception : elle voyage dans ce bundle. */
async function cleAnonServie(site) {
  const html = await texte(site + "/login");
  const chunks = [...html.matchAll(/\/_next\/static\/chunks\/[^"']+\.js/g)].map((m) => m[0]);
  for (const chemin of [...new Set(chunks)]) {
    const corps = await texte(site + chemin);
    for (const format of FORMATS_CLE_PUBLIQUE) {
      const trouve = corps.match(format);
      if (trouve) return trouve[0];
    }
  }
  return null;
}

async function resout(hote) {
  try {
    await lookup(hote);
    return true;
  } catch {
    return false;
  }
}

async function codeDe(url, entetes = {}) {
  try {
    const res = await fetch(url, { headers: entetes, signal: AbortSignal.timeout(15_000) });
    return res.status;
  } catch {
    return 0;
  }
}

async function main() {
  const i = process.argv.indexOf("--site");
  const site = (i > -1 ? process.argv[i + 1] : SITE_DEFAUT).replace(/\/+$/, "");
  console.log(gras(`\nSanté de la production — ${site}`));

  const url = await urlSupabaseServie(site);
  const hote = url ? url.replace("https://", "") : null;
  const dep = verdictDependance({
    url,
    resout: hote ? await resout(hote) : false,
    code: url ? await codeDe(url + "/rest/v1/") : 0,
  });

  if (dep.sante === SANTE.OK) {
    console.log(`  ${vert("✓")} base de données — ${dep.detail}`);
  } else {
    console.log(`  ${rouge("✗")} base de données — ${dep.detail}`);
    console.log(
      jaune(
        [
          "",
          "  Le site répond, mais le produit est INUTILISABLE : ni connexion, ni",
          "  devis, ni catalogue. Les pages s'affichent et les erreurs sont",
          "  traduites en messages rassurants — c'est ce qui rend la panne",
          "  invisible.",
          "",
          "  Cause la plus probable, et de loin : le projet Supabase est EN PAUSE.",
          "  Le plan gratuit endort un projet après environ une semaine sans",
          "  trafic ; son nom d'hôte cesse alors de résoudre, exactement comme",
          "  s'il avait été supprimé.",
          "",
          "  NE PAS conclure à une suppression : `supabase projects list` ne",
          "  montre pas toujours un projet endormi, et cette absence a déjà été",
          "  prise pour une preuve pendant plusieurs jours.",
          "",
          "  Geste : le réveiller depuis le tableau de bord Supabase (Restore).",
          "  Pour que ça cesse : passer en plan Pro.",
          "",
          "  Si le réveil n'y change rien, alors seulement : vérifier",
          "  NEXT_PUBLIC_SUPABASE_URL dans Vercel.",
          "",
        ].join(String.fromCharCode(10))
      )
    );
    process.exit(1);
  }

  // La base répond : on peut enfin poser la question de sécurité.
  const cle = await cleAnonServie(site);
  if (!cle) {
    console.log(`  ${jaune("●")} clé publique introuvable dans le bundle — fuite non vérifiable`);
    process.exit(0);
  }
  // Toutes les tables sensibles, pas seulement `devis` : `clients` porte les
  // coordonnées du client final, `profiles` celles de l'artisan. La question
  // « est-ce étanche ? » ne se pose pas table par table.
  const parTable = {};
  for (const table of TABLES_SENSIBLES) {
    let lignes = 0;
    let code = 0;
    try {
      const res = await fetch(`${url}/rest/v1/${table}?select=*&limit=1`, {
        headers: { apikey: cle },
        signal: AbortSignal.timeout(15_000),
      });
      code = res.status;
      if (code === 200) {
        const json = await res.json();
        lignes = Array.isArray(json) ? json.length : 0;
      }
    } catch {
      code = 0;
    }
    parTable[table] = verdictFuiteAnon({ code, lignes });
  }

  const fuite = agregerFuites(parTable);
  if (fuite.fuite === "ferme") {
    console.log(`  ${vert("✓")} étanchéité — ${fuite.detail}`);
    console.log("");
    process.exit(0);
  }
  if (fuite.fuite === "ouverte") {
    console.log(`  ${rouge("✗")} FUITE — ${fuite.detail}`);
    console.log(
      jaune(
        [
          "",
          "  La clé anon est publique (elle est dans le bundle) : ces devis sont",
          "  lisibles par n'importe qui. Appliquer",
          "  supabase/migrations/008_rls_partage_public.sql dans le SQL Editor.",
          "",
        ].join(String.fromCharCode(10))
      )
    );
    process.exit(1);
  }
  console.log(`  ${jaune("●")} lecture publique — ${fuite.detail}`);
  process.exit(1);
}

main().catch((e) => {
  console.error(rouge(`\n✗ Vérification impossible : ${e.message.split("\n")[0]}\n`));
  process.exit(1);
});
