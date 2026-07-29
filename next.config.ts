import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

const nextConfig: NextConfig = {
  /**
   * Répertoire de build isolable.
   *
   * `next dev` et `next build` partagent `.next`. Lancer l'un pendant que
   * l'autre tourne laisse le serveur servir des pages SANS CSS — et toute
   * mesure prise dans cet état invente des défauts (des champs de 32 px
   * mesurés à 21). `npm run verify:ui` s'attribue donc son propre répertoire
   * via cette variable : il ne peut plus interférer avec un `npm run dev` en
   * cours, ni l'inverse.
   */
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Le lint est propre (`npm run lint` = 0 erreur) : on l'applique au build
  // pour bloquer toute régression de qualité avant déploiement.
  serverExternalPackages: ["@react-pdf/renderer", "canvas"],
  // Photo → devis : les photos (base64) dépassent la limite par défaut (1 Mo)
  // des Server Actions. Redimensionnées côté client à ~1280px, 3 max → 6 Mo suffit.
  experimental: {
    serverActions: { bodySizeLimit: "6mb" },
  },
};

/**
 * Sentry — le wrapping n'ajoute que l'outillage de build (instrumentation,
 * source maps). Il reste inoffensif sans configuration : l'upload des source
 * maps n'est tenté que si `SENTRY_AUTH_TOKEN` est fourni, sinon il est désactivé
 * proprement. Sans DSN, les fichiers de config Sentry sont eux-mêmes no-op.
 */
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
  silent: true,
  webpack: { treeshake: { removeDebugLogging: true } },
});
