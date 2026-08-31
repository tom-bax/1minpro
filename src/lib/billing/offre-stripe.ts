/**
 * Cohérence entre l'offre AFFICHÉE et le prix RÉELLEMENT facturé — pur et testable.
 *
 * LE DÉFAUT QUE CE MODULE FERME. `plan.ts` déclare `PRO_PRICE_EUR = 29` et
 * `PRO_PRICE_BASIS = "HT"`, avec ce commentaire : « Doit correspondre au réglage
 * du prix dans le dashboard Stripe, sinon l'artisan est débité d'un montant
 * différent de celui annoncé. » Cette correspondance n'était vérifiée par RIEN :
 * une phrase dans un commentaire, face à un réglage fait dans une interface web,
 * des semaines plus tard, par quelqu'un qui ne relit pas ce fichier.
 *
 * L'écart le plus probable est aussi le plus coûteux : un prix créé « taxes
 * incluses » face à un affichage « 29 € HT ». L'artisan est alors débité de
 * 29 € TTC (≈ 24,17 € HT) au lieu des ≈ 34,80 € TTC annoncés — **environ 17 %
 * de recette en moins**, sur chaque abonnement, chaque mois, sans le moindre
 * signal. Ni erreur, ni alerte, ni ligne de log : juste un chiffre plus petit.
 *
 * CE QUI CHANGE. Le prix Stripe est désormais LU et confronté à l'offre affichée
 * avant toute création de session de paiement. Un écart n'est plus silencieux :
 * il devient un refus, nommé, avant que quoi que ce soit ne soit débité.
 *
 * Ce module ne tranche PAS l'arbitrage HT/TTC — c'est une décision commerciale.
 * Il rend seulement impossible de le laisser incohérent sans le savoir.
 */

import { PRO_PRICE_EUR, PRO_PRICE_BASIS, PRO_PERIOD } from "./plan";

/**
 * Ce qu'on lit d'un `Stripe.Price`, réduit au strict nécessaire.
 *
 * Type local plutôt que `Stripe.Price` : ce module doit rester testable sans
 * client Stripe, et une montée de version du SDK ne doit pas casser la décision.
 */
export type PrixStripe = {
  unit_amount: number | null;
  currency: string | null;
  /** "exclusive" = HT · "inclusive" = TTC · "unspecified" = non réglé */
  tax_behavior: string | null;
  recurring: { interval: string | null; interval_count: number | null } | null;
  active: boolean | null;
};

export type Divergence = {
  champ: string;
  attendu: string;
  trouve: string;
  /** Ce que ça produit concrètement si on laisse passer. */
  consequence: string;
};

export type VerdictOffre = { coherent: true } | { coherent: false; divergences: Divergence[] };

/** Comportement fiscal Stripe correspondant à la base de taxation affichée. */
export const COMPORTEMENT_ATTENDU = PRO_PRICE_BASIS === "HT" ? "exclusive" : "inclusive";

/** Montant attendu, en centimes — l'unité de Stripe. */
export const CENTIMES_ATTENDUS = Math.round(PRO_PRICE_EUR * 100);

const centimesEnEuros = (c: number) => (c / 100).toFixed(2).replace(".", ",") + " €";

/**
 * Confronte un prix Stripe à l'offre affichée.
 *
 * Rend TOUTES les divergences, pas seulement la première : quand un prix est à
 * refaire, autant savoir tout ce qui cloche en une fois.
 */
export function verifierOffreStripe(prix: PrixStripe | null | undefined): VerdictOffre {
  const divergences: Divergence[] = [];

  if (!prix) {
    return {
      coherent: false,
      divergences: [{
        champ: "price",
        attendu: `un tarif actif de ${PRO_PRICE_EUR} € ${PRO_PRICE_BASIS} par ${PRO_PERIOD}`,
        trouve: "aucun tarif lisible",
        consequence:
          "impossible de savoir ce qui serait débité : on ne propose pas un paiement dont on ignore le montant",
      }],
    };
  }

  if (prix.active === false) {
    divergences.push({
      champ: "active",
      attendu: "un tarif actif",
      trouve: "tarif archivé",
      consequence: "le paiement échouerait après que l'artisan a saisi sa carte",
    });
  }

  if (prix.unit_amount !== CENTIMES_ATTENDUS) {
    divergences.push({
      champ: "unit_amount",
      attendu: `${CENTIMES_ATTENDUS} centimes (${centimesEnEuros(CENTIMES_ATTENDUS)})`,
      trouve: prix.unit_amount === null ? "aucun montant fixe" : `${prix.unit_amount} centimes (${centimesEnEuros(prix.unit_amount)})`,
      consequence: "l'artisan serait débité d'un montant différent de celui qui lui a été annoncé",
    });
  }

  if ((prix.currency ?? "").toLowerCase() !== "eur") {
    divergences.push({
      champ: "currency",
      attendu: "eur",
      trouve: prix.currency ?? "aucune devise",
      consequence: "le montant débité dépendrait d'un taux de change jamais affiché",
    });
  }

  const interval = prix.recurring?.interval ?? null;
  const nb = prix.recurring?.interval_count ?? null;
  if (interval !== "month" || (nb !== null && nb !== 1)) {
    divergences.push({
      champ: "recurring",
      attendu: "tous les mois (interval=month, interval_count=1)",
      trouve: interval === null ? "paiement unique, pas un abonnement" : `interval=${interval}, interval_count=${nb ?? "?"}`,
      consequence: `la périodicité facturée ne serait pas celle affichée (« par ${PRO_PERIOD} »)`,
    });
  }

  // Le cœur du sujet. `unspecified` est traité comme une divergence à part
  // entière : un prix dont la base de taxation n'est pas réglée sera interprété
  // par Stripe selon le contexte, donc pas de façon garantie — et c'est
  // exactement l'ambiguïté qui coûte ~17 % de recette sans prévenir.
  if (prix.tax_behavior !== COMPORTEMENT_ATTENDU) {
    const lu = prix.tax_behavior ?? "non réglé";
    divergences.push({
      champ: "tax_behavior",
      attendu: `${COMPORTEMENT_ATTENDU} (l'offre est affichée en ${PRO_PRICE_BASIS})`,
      trouve: lu,
      consequence:
        lu === "inclusive" && PRO_PRICE_BASIS === "HT"
          ? `le tarif est taxes incluses alors qu'il est annoncé ${PRO_PRICE_BASIS} : environ 17 % de recette en moins que le prix affiché`
          : `la base de taxation facturée ne correspond pas à la base affichée (${PRO_PRICE_BASIS})`,
    });
  }

  return divergences.length === 0 ? { coherent: true } : { coherent: false, divergences };
}

/**
 * Résumé d'une incohérence pour les JOURNAUX — jamais pour l'écran.
 *
 * L'artisan ne peut rien faire d'un `tax_behavior` : il voit
 * `PAIEMENT_INDISPONIBLE`, et le détail part vers Sentry pour qu'on le corrige.
 */
export function resumerDivergences(divergences: readonly Divergence[]): string {
  return divergences
    .map((d) => `${d.champ}: attendu ${d.attendu}, trouvé ${d.trouve} — ${d.consequence}`)
    .join(" | ");
}
