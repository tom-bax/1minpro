import * as Sentry from "@sentry/nextjs";

/**
 * Point d'entrée d'instrumentation Next.js (App Router).
 *
 * `register()` charge la config Sentry adaptée au runtime. Les fichiers de config
 * sont eux-mêmes skip-gracieux : sans `SENTRY_DSN`, l'import ne fait rien.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("../sentry.server.config");
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    await import("../sentry.edge.config");
  }
}

/**
 * Capture les erreurs non gérées des Server Components, route handlers et server
 * actions (hook Next.js `onRequestError`). No-op si Sentry n'est pas initialisé.
 */
export const onRequestError = Sentry.captureRequestError;
