import * as Sentry from "@sentry/nextjs";

/**
 * Sentry — runtime Node (Server Components, route handlers, server actions, cron).
 *
 * Skip-gracieux (invariant env de 1minpro) : sans `SENTRY_DSN`, on n'initialise
 * rien — aucun overhead, aucun risque de crash par la seule absence de variable.
 * Le DSN est fourni côté serveur uniquement (variable non publique).
 */
const dsn = process.env.SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
    // 10 % des requêtes tracées : assez pour repérer les lenteurs, coût maîtrisé.
    tracesSampleRate: 0.1,
    // Données artisan/client sensibles : on n'envoie pas de PII par défaut.
    sendDefaultPii: false,
  });
}
