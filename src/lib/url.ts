import { headers } from "next/headers";

/**
 * Détermine l'origine absolue du site dans un contexte serveur.
 *
 * Priorité :
 *   1. `NEXT_PUBLIC_SITE_URL` (canonique, recommandé en prod)
 *   2. En-têtes de la requête (`x-forwarded-host` / `host`) — gère les
 *      déploiements de preview Vercel et le dev local
 *   3. Fallback `https://1minpro.com`
 */
export async function getSiteOrigin(): Promise<string> {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");
  if (fromEnv) return fromEnv;

  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    if (host) {
      const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
      return `${proto}://${host}`;
    }
  } catch {
    // hors contexte requête — on tombe sur le fallback
  }

  return "https://1minpro.com";
}
