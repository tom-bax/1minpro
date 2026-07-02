import { randomBytes } from "node:crypto";

/**
 * Utilitaires de partage de devis (génération de token, expiration).
 * Logique pure — entièrement testable, sans dépendance réseau ni DB.
 */

/** Durée de validité d'un lien de partage par défaut, en jours. */
export const SHARE_DEFAULT_VALIDITE_JOURS = 30;

/**
 * Génère un token de partage URL-safe.
 * 32 octets → 43 caractères base64url (entropie ≈ 256 bits, non devinable).
 */
export function generateShareToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/**
 * Calcule la date d'expiration d'un partage à partir d'un nombre de jours.
 * @param days  nombre de jours de validité (min. 1)
 * @param from  date de référence (défaut : maintenant)
 */
export function computeShareExpiry(
  days: number = SHARE_DEFAULT_VALIDITE_JOURS,
  from: Date = new Date()
): Date {
  const safeDays = Number.isFinite(days) && days >= 1 ? Math.floor(days) : SHARE_DEFAULT_VALIDITE_JOURS;
  const d = new Date(from.getTime());
  d.setDate(d.getDate() + safeDays);
  return d;
}

/**
 * Un partage est-il encore valide ?
 * @param expiresAt  date ISO d'expiration, ou null (= jamais expiré)
 * @param now        date de référence (défaut : maintenant)
 */
export function isShareValid(
  expiresAt: string | null | undefined,
  now: Date = new Date()
): boolean {
  if (!expiresAt) return true;
  const ts = new Date(expiresAt).getTime();
  if (Number.isNaN(ts)) return false;
  return ts > now.getTime();
}

/**
 * Construit l'URL publique absolue d'un devis partagé.
 * @param baseUrl  origine du site (ex: "https://1minpro.com"), sans slash final requis
 */
export function buildShareUrl(baseUrl: string, token: string): string {
  const trimmed = baseUrl.replace(/\/+$/, "");
  return `${trimmed}/devis/${token}`;
}
