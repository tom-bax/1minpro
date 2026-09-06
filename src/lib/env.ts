import { z } from "zod";
import { stripNonAsciiPrintable } from "@/lib/supabase/sanitize";
import { clePublique, cleDeService, urlProjet } from "@/lib/supabase/noms-de-cles";

/**
 * Schéma des variables d'environnement (serveur).
 *
 * Contrat de résilience du projet : seules les variables SANS lesquelles aucune
 * page ne peut fonctionner sont **requises** (Supabase public URL + clé anon).
 * Tout ce qui bénéficie d'un « skip gracieux » côté code — Anthropic, Resend,
 * Upstash, Stripe, Sentry — est **optionnel** et ne doit jamais faire planter
 * l'application par sa seule absence.
 *
 * ⚠️ Ne pas importer depuis un composant client : certaines variables sont
 * secrètes (service_role, clés API) et seraient `undefined` côté navigateur.
 */
export const envSchema = z.object({
  // ── Requis : cœur auth/DB, nécessaire au rendu de n'importe quelle page ────
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),

  // ── Optionnels : dégradation gracieuse gérée par le code appelant ──────────
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  RESEND_FROM: z.string().min(1).optional(),
  UPSTASH_REDIS_REST_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),
  STRIPE_SECRET_KEY: z.string().min(1).optional(),
  STRIPE_PRICE_ID: z.string().min(1).optional(),
  STRIPE_WEBHOOK_SECRET: z.string().min(1).optional(),
  NEXT_PUBLIC_SITE_URL: z.string().url().optional(),
  SENTRY_DSN: z.string().url().optional(),
  NEXT_PUBLIC_SENTRY_DSN: z.string().url().optional(),
  CRON_SECRET: z.string().min(1).optional(),
  // Adresse professionnelle des mentions légales (art. 6-III LCEN). Optionnelle :
  // `lib/legal.ts` applique un défaut, mais la variable doit être déclarée ici
  // pour rester la source unique du contrat d'environnement.
  LEGAL_ADDRESS: z.string().min(1).optional(),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | null = null;

/**
 * Accès typé et validé aux variables d'environnement.
 *
 * Évaluation **paresseuse** (au premier appel, à l'exécution) — jamais au build —
 * pour ne prendre aucun risque de casser le déploiement. En cas de variable
 * requise manquante, lève une erreur Zod claire qui la liste.
 */
export function getEnv(): Env {
  if (cached) return cached;
  cached = envSchema.parse({
    // Nettoyage défensif des valeurs cœur auth/DB : un caractère non-Latin1
    // collé par erreur dans Vercel casse les en-têtes HTTP côté serveur aussi
    // (server.ts / admin.ts passent par getEnv). Voir supabase/sanitize.ts.
    // Les DEUX conventions de nommage Supabase sont acceptées — voir
    // `supabase/noms-de-cles.ts`. L'intégration officielle Vercel ↔ Supabase ne
    // pose que les nouveaux noms (`…PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`) ;
    // sans ce repli, il fallait recopier les clés à la main dans Vercel.
    NEXT_PUBLIC_SUPABASE_URL: stripNonAsciiPrintable(urlProjet()),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: stripNonAsciiPrintable(clePublique()),
    SUPABASE_SERVICE_ROLE_KEY: cleDeService(),
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    RESEND_FROM: process.env.RESEND_FROM,
    UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
    UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN,
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
    STRIPE_PRICE_ID: process.env.STRIPE_PRICE_ID,
    STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    SENTRY_DSN: process.env.SENTRY_DSN,
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
    CRON_SECRET: process.env.CRON_SECRET,
    LEGAL_ADDRESS: process.env.LEGAL_ADDRESS,
  });
  return cached;
}
