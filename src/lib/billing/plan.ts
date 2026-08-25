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

/**
 * Montant mensuel du plan Pro, en euros.
 *
 * RÉCONCILIÉ AVEC STRIPE le 2026-08-24. Ce module portait `29`, hérité du
 * codage en dur de `tarifs.tsx` — un montant qui n'a **jamais existé côté
 * Stripe**. Les tarifs réels du compte (mode live comme mode test) sont :
 * Pro mensuel **19,90 €**, Pro annuel 199 €, Bailleur annuel 99 €.
 *
 * L'en-tête de ce fichier désigne Stripe comme faisant foi pour le montant :
 * c'est donc lui qui a tranché, pas une préférence. Changer le prix de vente
 * se fait dans Stripe D'ABORD, puis ici.
 */
export const PRO_PRICE_EUR = 19.9;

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
 * Montant en écriture française.
 *
 * L'interpolation directe d'un nombre écrit « 19.9 € » : un point décimal et
 * une seule décimale, ce qu'aucun prix français n'affiche. Un montant entier,
 * lui, ne doit pas gagner « ,00 ».
 *
 * @example formaterEuros(19.9) → "19,90"   formaterEuros(29) → "29"
 */
function formaterEuros(montant: number): string {
  const decimales = Number.isInteger(montant) ? 0 : 2;
  return montant.toLocaleString("fr-FR", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
}

/**
 * Prix formaté pour l'affichage, en français.
 * @example formatProPrice() → "19,90 € / mois HT"
 */
export function formatProPrice(): string {
  return `${formatProAmount()} ${formatProPeriod()}`;
}

/** Montant seul, formaté (sans périodicité) — ex. "19,90 €". */
export function formatProAmount(): string {
  return `${formaterEuros(PRO_PRICE_EUR)} €`;
}

/** Suffixe périodicité — ex. "/ mois HT". */
export function formatProPeriod(): string {
  return `/ ${PRO_PERIOD} ${PRO_PRICE_BASIS}`;
}
