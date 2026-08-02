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

  /**
   * En-têtes de sécurité — aucun n'était posé (vérifié en production : seul le
   * `Strict-Transport-Security` de Vercel répondait).
   *
   * LE DÉFAUT QUI JUSTIFIE CE BLOC. `/devis/<token>` est une page PUBLIQUE qui
   * porte les boutons « Accepter » et « Refuser » d'un devis — un engagement
   * contractuel. Sans `frame-ancestors`, n'importe quel site peut la charger
   * dans un cadre invisible et faire cliquer le client de l'artisan sans qu'il
   * sache sur quoi. Le lien de partage circule par email : il suffit qu'il soit
   * transféré une fois pour qu'un tiers l'obtienne.
   *
   * Volontairement PAS de CSP complète ici : Next injecte des scripts en ligne,
   * et une politique posée à l'aveugle casserait l'application sans que rien ne
   * le signale avant la production. `frame-ancestors` est la seule directive
   * qui ne restreint rien d'autre — donc la seule sûre sans mesure préalable.
   */
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Deux formulations du même interdit : la moderne, et celle que
          // comprennent les navigateurs qui ignorent la CSP.
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
          // Empêche un PDF ou un JSON d'être réinterprété comme du HTML.
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Le jeton de partage vit dans l'URL : vers un site tiers, on n'envoie
          // que l'origine. C'est le défaut des navigateurs récents — l'écrire le
          // rend vrai partout, et indépendant de ce défaut.
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Aucune de ces API n'est utilisée (les photos passent par un champ
          // fichier, pas par `getUserMedia`) : les refuser ne coûte rien et
          // ferme la porte à un script tiers qui les demanderait.
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
        ],
      },
    ];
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
