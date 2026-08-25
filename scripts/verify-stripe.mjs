#!/usr/bin/env node
/**
 * Confronte le tarif Stripe RÉELLEMENT configuré à l'offre affichée.
 *
 *   node scripts/verify-stripe.mjs            # mode test
 *   node scripts/verify-stripe.mjs --live     # mode live (ouverture des ventes)
 *
 * POURQUOI CE SCRIPT EXISTE, EN PLUS DE LA GARDE DE PAIEMENT.
 *
 * `createCheckoutSession()` compare déjà le tarif à l'offre — mais seulement au
 * moment où un artisan clique. Le premier à découvrir une incohérence serait
 * donc un client. Ce script pose la même question avant, et sans transaction.
 *
 * IL VÉRIFIE AUSSI À QUEL PRODUIT LE TARIF APPARTIENT, et c'est le point le
 * moins évident. Ce compte Stripe est partagé avec d'autres projets : on y
 * trouve « KazaLoc - Pro » à 19,90 €/mois à côté de « 1minpro Pro » à 29 €.
 * Lire un tarif sans regarder son produit fait donc lire le prix de quelqu'un
 * d'autre — les deux montants sont plausibles, et l'erreur est muette. Elle a
 * été commise une fois, le 2026-08-24 : `PRO_PRICE_EUR` a été « réconcilié » à
 * 19,90 € avant qu'un contrôle du produit ne rétablisse 29 €.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ESC = String.fromCharCode(27);
const couleur = (c) => (s) => `${ESC}[${c}m${s}${ESC}[0m`;
const vert = couleur(32);
const rouge = couleur(31);
const jaune = couleur(33);
const gras = couleur(1);

const LIVE = process.argv.includes("--live");

/** Nom attendu du produit — le garde-fou contre le compte partagé. */
const PRODUIT_ATTENDU = /1minpro/i;

function abandonner(raison, remede) {
  console.log(rouge(gras(`\nKO ${raison}`)));
  if (remede) console.log(jaune(remede));
  process.exit(1);
}

// ── L'offre affichée, lue dans sa source unique ──────────────────────────────
// On lit `plan.ts` plutôt que de recopier ses valeurs : une copie diverge, et
// c'est exactement le genre de divergence que ce script cherche.
function offreAffichee() {
  const src = readFileSync(join(RACINE, "src", "lib", "billing", "plan.ts"), "utf8");
  const lire = (nom, motif) => {
    const m = src.match(motif);
    if (!m) abandonner(`${nom} illisible dans plan.ts — le format a changé ?`);
    return m[1];
  };
  return {
    euros: Number(lire("PRO_PRICE_EUR", /export const PRO_PRICE_EUR\s*=\s*([\d.]+)/)),
    base: lire("PRO_PRICE_BASIS", /export const PRO_PRICE_BASIS\s*=\s*"(\w+)"/),
    periode: lire("PRO_PERIOD", /export const PRO_PERIOD\s*=\s*"(\w+)"/),
  };
}

function identifiantTarif() {
  const depuisEnv = process.env.STRIPE_PRICE_ID;
  if (depuisEnv) return depuisEnv;

  const f = join(RACINE, ".env.local");
  if (existsSync(f)) {
    const m = readFileSync(f, "utf8").match(/^STRIPE_PRICE_ID\s*=\s*"?([^"\r\n]+)"?/m);
    if (m && m[1]) return m[1];
  }
  return null;
}

function lireTarif(id) {
  const args = ["prices", "retrieve", id, "-d", "expand[]=product"];
  if (LIVE) args.push("--live");
  const r = spawnSync("stripe", args, { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
  const sortie = (r.stdout || "") + (r.stderr || "");

  if (r.error) {
    abandonner(
      "la CLI Stripe est introuvable",
      "  Installe-la (https://stripe.com/docs/stripe-cli) puis `stripe login`."
    );
  }
  const debut = sortie.indexOf("{");
  const fin = sortie.lastIndexOf("}");
  if (debut === -1 || fin <= debut) abandonner(`réponse Stripe illisible :\n${sortie.slice(0, 400)}`);

  const objet = JSON.parse(sortie.slice(debut, fin + 1));
  if (objet.error) {
    abandonner(
      `Stripe refuse la lecture de ${id} : ${objet.error.message}`,
      LIVE ? "" : "  Ce tarif est peut-être en mode live : réessaie avec --live."
    );
  }
  return objet;
}

// ── Mesure ───────────────────────────────────────────────────────────────────
console.log(gras(`\nTarif Stripe ${LIVE ? "LIVE" : "test"} confronte a l'offre affichee\n`));

const offre = offreAffichee();
const id = identifiantTarif();
if (!id) {
  abandonner(
    "STRIPE_PRICE_ID absent (environnement et .env.local)",
    "  Renseigne-le avant de verifier : c'est le tarif que le paiement utilisera."
  );
}

const prix = lireTarif(id);
const produit = typeof prix.product === "object" ? prix.product : { name: "(non déployé)", id: prix.product };
const centimesAttendus = Math.round(offre.euros * 100);
const periodeAttendue = offre.periode === "mois" ? "month" : offre.periode === "an" ? "year" : offre.periode;
const taxeAttendue = offre.base === "HT" ? "exclusive" : "inclusive";

console.log(`  affiché    : ${offre.euros} € ${offre.base} / ${offre.periode}`);
console.log(`  tarif      : ${id}`);
console.log(`  produit    : ${produit.name}  (${produit.id})\n`);

const controles = [
  {
    nom: "produit",
    ok: PRODUIT_ATTENDU.test(produit.name || ""),
    trouve: produit.name,
    attendu: "un produit 1minpro",
    pourquoi: "ce compte est partagé : un autre produit a un tarif tout aussi plausible",
  },
  { nom: "montant", ok: prix.unit_amount === centimesAttendus, trouve: `${prix.unit_amount} centimes`, attendu: `${centimesAttendus} centimes` },
  { nom: "devise", ok: prix.currency === "eur", trouve: prix.currency, attendu: "eur" },
  { nom: "périodicité", ok: prix.recurring?.interval === periodeAttendue && (prix.recurring?.interval_count ?? 1) === 1, trouve: `${prix.recurring?.interval} ×${prix.recurring?.interval_count ?? 1}`, attendu: `${periodeAttendue} ×1` },
  {
    nom: "base de taxation",
    ok: prix.tax_behavior === taxeAttendue,
    trouve: prix.tax_behavior ?? "non réglé",
    attendu: taxeAttendue,
    pourquoi: "« unspecified » n'est pas « probablement bon » : c'est l'ambiguïté qui coûte la recette",
  },
  { nom: "actif", ok: prix.active === true, trouve: String(prix.active), attendu: "true" },
  {
    nom: "mode",
    ok: prix.livemode === LIVE,
    trouve: prix.livemode ? "live" : "test",
    attendu: LIVE ? "live" : "test",
    pourquoi: "un tarif de test ne peut encaisser aucun paiement réel",
  },
];

let echecs = 0;
for (const c of controles) {
  if (c.ok) {
    console.log(`  ${vert("OK")} ${c.nom.padEnd(18)} ${c.trouve}`);
  } else {
    echecs++;
    console.log(`  ${rouge("KO")} ${c.nom.padEnd(18)} ${c.trouve}   (attendu : ${c.attendu})`);
    if (c.pourquoi) console.log(`       ${jaune(c.pourquoi)}`);
  }
}

if (echecs > 0) {
  console.log(rouge(gras(`\nKO ${echecs} divergence(s) — le paiement sera refuse par createCheckoutSession()`)));
  console.log(jaune("  Procedure complete : docs/OUVRIR-LES-VENTES.md"));
  process.exit(1);
}

console.log(vert(gras("\ntarif conforme a l'offre affichee")));
