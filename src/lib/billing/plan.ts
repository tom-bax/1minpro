/**
 * Offre commerciale — **source unique de vérité** du prix affiché.
 *
 * Avant ce module, « 29 € » était codé en dur dans `components/marketing/tarifs.tsx`
 * uniquement, et la page `/app/abonnement` n'affichait **aucun prix** : l'artisan
 * cliquait « Passer au plan Pro » et découvrait le montant sur Stripe. Tout prix
 * montré à l'utilisateur doit désormais venir d'ici.
 *
 * ⚠️ Le montant réellement débité est celui du **prix Stripe** (`STRIPE_PRICE_ID`).
 * Ce module ne facture rien : il garantit que ce qui est *affiché* est cohérent
 * partout. Si le prix Stripe change, mettre à jour `PRO_PRICE_EUR` ici.
 */

/** Montant mensuel du plan Pro, en euros. */
export const PRO_PRICE_EUR = 29;

/**
 * Base de taxation du prix affiché.
 *
 * `HT` (hors taxes) est l'usage B2B en France — la cible de 1minpro est une
 * clientèle professionnelle (artisans). Doit correspondre au réglage du prix
 * dans le dashboard Stripe, sinon l'artisan est débité d'un montant différent
 * de celui annoncé.
 */
export const PRO_PRICE_BASIS = "HT" as const;

/** Périodicité de facturation. */
export const PRO_PERIOD = "mois" as const;

/** Devis inclus par mois dans l'offre gratuite (aligné sur `subscription.ts`). */
export { FREE_DEVIS_PER_MONTH, FREE_MODIFS_PER_DEVIS } from "./subscription";

/**
 * Prix formaté pour l'affichage, en français.
 * @example formatProPrice() → "29 € / mois HT"
 */
export function formatProPrice(): string {
  return `${PRO_PRICE_EUR} € / ${PRO_PERIOD} ${PRO_PRICE_BASIS}`;
}

/** Montant seul, formaté (sans périodicité) — ex. "29 €". */
export function formatProAmount(): string {
  return `${PRO_PRICE_EUR} €`;
}

/** Suffixe périodicité — ex. "/ mois HT". */
export function formatProPeriod(): string {
  return `/ ${PRO_PERIOD} ${PRO_PRICE_BASIS}`;
}
