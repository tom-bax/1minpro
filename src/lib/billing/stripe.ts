import Stripe from "stripe";

/**
 * Client Stripe (serveur uniquement).
 *
 * Suit le pattern de résilience du projet (cf. `lib/email.ts`, `lib/ratelimit.ts`) :
 * sans `STRIPE_SECRET_KEY`, `getStripe()` renvoie `null` et les flux de paiement
 * sont désactivés proprement plutôt que de faire planter l'app.
 */
export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  return new Stripe(key);
}

/** Price ID Stripe du plan payant (créé dans le dashboard Stripe). */
export function getProPriceId(): string | null {
  return process.env.STRIPE_PRICE_ID ?? null;
}

/** Le paiement est-il configuré (clé + price) ? */
export function isBillingConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID);
}
