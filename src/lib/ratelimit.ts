import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import * as Sentry from "@sentry/nextjs";

// 20 générations par artisan par 24h glissantes
// Retourne null si Upstash n'est pas configuré (mode dev sans vars)
function createRatelimiter(): Ratelimit | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  const redis = new Redis({ url, token });
  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(20, "24 h"),
    prefix: "1minpro:generate",
    analytics: true,
  });
}

export const ratelimiter = createRatelimiter();

export type RateLimitVerdict = {
  allowed: boolean;
  remaining: number;
  reset: Date;
};

/** Verdict permissif — limiteur absent ou injoignable. */
function allowAll(): RateLimitVerdict {
  return { allowed: true, remaining: 999, reset: new Date() };
}

/** Contrat minimal attendu d'un limiteur — rend la panne testable. */
type Limiter = Pick<Ratelimit, "limit">;

/**
 * Applique le rate-limit en **tolérant la panne du limiteur**.
 *
 * Incident prod (2026-07-14) : la base Upstash avait été supprimée alors que
 * `UPSTASH_REDIS_REST_*` restaient définies dans Vercel → le limiteur
 * s'initialisait, puis `limit()` levait `ENOTFOUND` → exception non rattrapée
 * chez les appelants → **500 sur les 3 features IA** (import de grille,
 * génération de devis, chat de modification).
 *
 * Décision : **fail-open**. Un limiteur injoignable ne doit pas couper le
 * produit. C'est cohérent avec le comportement déjà en place quand Upstash
 * n'est pas configuré du tout (`ratelimiter === null` → tout est autorisé), et
 * le rate-limit est ici un garde-fou de **coût**, pas un contrôle de sécurité.
 * Le plafond d'abus reste assuré par le **quota freemium mensuel** (compteur en
 * base, `lib/billing/subscription.ts`), indépendant d'Upstash.
 */
export async function resolveRateLimit(
  limiter: Limiter | null,
  userId: string
): Promise<RateLimitVerdict> {
  if (!limiter) return allowAll();

  try {
    const { success, remaining, reset } = await limiter.limit(userId);
    return { allowed: success, remaining, reset: new Date(reset) };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[checkRateLimit] limiteur injoignable — fail-open:", msg);
    Sentry.captureException(err, {
      tags: { feature: "ratelimit", kind: "unreachable" },
    });
    return allowAll();
  }
}

export async function checkRateLimit(userId: string): Promise<RateLimitVerdict> {
  return resolveRateLimit(ratelimiter, userId);
}
