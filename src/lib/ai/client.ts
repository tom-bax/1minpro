import Anthropic from "@anthropic-ai/sdk";
import { AI_MAX_RETRIES } from "./config";

/**
 * Fabrique unique du client Anthropic — **toujours borné dans le temps**.
 *
 * Les cinq points d'appel du produit (génération de devis, chat de
 * modification, import de grille, démo publique et son chat) instanciaient
 * chacun `new Anthropic({ apiKey })` **sans timeout**. Conséquence : un appel
 * qui traîne occupe la fonction jusqu'à la limite de la plateforme, et
 * l'artisan reste devant un indicateur de chargement sans fin avant de recevoir
 * une erreur d'infrastructure incompréhensible.
 *
 * Passer par cette fabrique garantit un délai maximal et une politique de
 * reprise homogènes partout.
 */
export function createAnthropicClient(apiKey: string, timeoutMs: number): Anthropic {
  return new Anthropic({
    apiKey,
    timeout: timeoutMs,
    maxRetries: AI_MAX_RETRIES,
  });
}

/**
 * L'erreur correspond-elle à un dépassement de délai (ou une coupure réseau) ?
 *
 * Permet de distinguer « le service a mis trop de temps » — où réessayer a du
 * sens — d'une erreur de fond, et d'afficher le bon message à l'artisan.
 */
export function isTimeoutError(err: unknown): boolean {
  if (err instanceof Anthropic.APIConnectionTimeoutError) return true;
  if (err instanceof Anthropic.APIConnectionError) return true;

  const name = (err as { name?: string } | null)?.name ?? "";
  if (name === "AbortError" || name === "TimeoutError") return true;

  const message = err instanceof Error ? err.message.toLowerCase() : "";
  return message.includes("timeout") || message.includes("timed out") || message.includes("aborted");
}

/** Message destiné à l'artisan quand un appel IA a dépassé le délai. */
export const AI_TIMEOUT_MESSAGE =
  "La génération a pris trop de temps. Réessaie dans un instant — si tu as joint des photos, en retirer une accélère le traitement.";
