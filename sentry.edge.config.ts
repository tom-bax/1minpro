import * as Sentry from "@sentry/nextjs";

/**
 * Sentry — runtime Edge (middleware, routes edge).
 *
 * Skip-gracieux : sans `SENTRY_DSN`, aucune initialisation. Voir
 * `sentry.server.config.ts` pour la logique commune.
 */
const dsn = process.env.SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
    tracesSampleRate: 0.1,
    sendDefaultPii: false,
  });
}
