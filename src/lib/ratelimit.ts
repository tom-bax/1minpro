import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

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

export async function checkRateLimit(
  userId: string
): Promise<{ allowed: boolean; remaining: number; reset: Date }> {
  if (!ratelimiter) {
    // Upstash non configuré — autorise tout (dev)
    return { allowed: true, remaining: 999, reset: new Date() };
  }

  const { success, remaining, reset } = await ratelimiter.limit(userId);
  return { allowed: success, remaining, reset: new Date(reset) };
}
