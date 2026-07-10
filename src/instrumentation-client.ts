import * as Sentry from "@sentry/nextjs";

/**
 * Sentry — runtime navigateur (erreurs client, navigations App Router).
 *
 * Skip-gracieux : sans `NEXT_PUBLIC_SENTRY_DSN`, aucune initialisation. Le DSN
 * client est **public** par nature (préfixe `NEXT_PUBLIC_`) — distinct du DSN
 * serveur, pour pouvoir n'activer que l'un ou l'autre.
 */
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
    tracesSampleRate: 0.1,
    sendDefaultPii: false,
  });
}

// Instrumente les transitions de navigation de l'App Router. No-op sans init.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
