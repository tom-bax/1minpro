import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Garde-fou structurel — il lit la SOURCE de l'action de paiement.
 *
 * POURQUOI. `createCheckoutSession()` passait `price: priceId` à la plateforme
 * de paiement sans jamais lire ce que ce tarif contenait. Le montant réellement
 * débité n'était donc confronté à rien : un tarif « taxes incluses » face à un
 * affichage hors taxes prélevait ~17 % de moins que le prix annoncé — sur
 * chaque abonnement, sans erreur, sans alerte, sans log.
 *
 * Aucun test de comportement ne peut attraper ça : il faudrait une vraie clé de
 * paiement et un vrai tarif mal réglé. Ce test vérifie donc la seule chose qui
 * soit vérifiable sans argent réel — que le chemin qui débite ne peut pas être
 * atteint sans être passé par la confrontation.
 *
 * Les détecteurs sont d'abord éprouvés sur une source fautive synthétique.
 */

const ACTION = join(process.cwd(), "src", "app", "(app)", "app", "abonnement", "_actions", "billing.ts");

/** Position de la première occurrence, ou -1. */
const pos = (src: string, motif: string) => src.indexOf(motif);

/** La confrontation précède-t-elle l'ouverture du paiement ? */
export function confrontationAvantPaiement(src: string): boolean {
  const verif = pos(src, "verifierOffreStripe(");
  const paiement = pos(src, "checkout.sessions.create");
  return verif !== -1 && paiement !== -1 && verif < paiement;
}

/** Une incohérence interrompt-elle le flux avant le paiement ? */
export function incoherenceInterrompt(src: string): boolean {
  const verif = pos(src, "verifierOffreStripe(");
  const paiement = pos(src, "checkout.sessions.create");
  if (verif === -1 || paiement === -1 || verif > paiement) return false;
  const entre = src.slice(verif, paiement);
  return /!\s*verdict\.coherent/.test(entre) && /return\s*\{\s*success:\s*false/.test(entre);
}

describe("detecteurs — controle positif sur une source fautive", () => {
  const fautif = `
    const session = await stripe.checkout.sessions.create({
      mode: "subscription", line_items: [{ price: priceId, quantity: 1 }],
    });
  `;

  it("repere l'absence totale de confrontation", () => {
    expect(confrontationAvantPaiement(fautif)).toBe(false);
    expect(incoherenceInterrompt(fautif)).toBe(false);
  });

  it("repere une confrontation placee APRES le paiement", () => {
    const tropTard = `
      const session = await stripe.checkout.sessions.create({ mode: "subscription" });
      const verdict = verifierOffreStripe(tarif);
    `;
    expect(confrontationAvantPaiement(tropTard)).toBe(false);
  });

  it("repere une confrontation dont le resultat n'est pas utilise", () => {
    // Le piege le plus credible : on lit le tarif, on calcule le verdict, et on
    // continue quand meme. La verification existe et ne protege de rien.
    const sansEffet = `
      const verdict = verifierOffreStripe(tarif);
      const session = await stripe.checkout.sessions.create({ mode: "subscription" });
    `;
    expect(confrontationAvantPaiement(sansEffet)).toBe(true);
    expect(incoherenceInterrompt(sansEffet)).toBe(false);
  });

  it("accepte une source qui confronte PUIS interrompt", () => {
    const sain = `
      const verdict = verifierOffreStripe(tarif);
      if (!verdict.coherent) { return { success: false, error: PAIEMENT_INDISPONIBLE }; }
      const session = await stripe.checkout.sessions.create({ mode: "subscription" });
    `;
    expect(confrontationAvantPaiement(sain)).toBe(true);
    expect(incoherenceInterrompt(sain)).toBe(true);
  });
});

describe("l'action de paiement reelle", () => {
  const src = readFileSync(ACTION, "utf8");

  it("est bien le fichier qui ouvre les paiements", () => {
    // Sans cette assertion, un chemin devenu faux rendrait tout le reste vert.
    expect(src).toContain("checkout.sessions.create");
    expect(src).toContain("createCheckoutSession");
  });

  it("confronte le tarif reel a l'offre affichee AVANT d'ouvrir un paiement", () => {
    expect(confrontationAvantPaiement(src)).toBe(true);
  });

  it("refuse d'ouvrir le paiement quand les deux divergent", () => {
    expect(incoherenceInterrompt(src)).toBe(true);
  });

  it("lit le tarif reel plutot que de supposer son contenu", () => {
    expect(src).toContain("prices.retrieve");
  });

  it("ne montre a l'artisan aucun detail sur lequel il ne peut rien", () => {
    // Le detail part dans les journaux ; a l'ecran, le message neutre du depot.
    expect(src).toContain("PAIEMENT_INDISPONIBLE");
    expect(src).toContain("resumerDivergences");
  });
});
