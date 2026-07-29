/**
 * Sentry — runtime navigateur (erreurs client, navigations App Router).
 *
 * CHARGEMENT DIFFÉRÉ, et volontairement. Un `import * as Sentry` statique fait
 * entrer tout le SDK dans le bundle partagé par TOUTES les pages : 127 ko
 * compressés, téléchargés y compris sur la landing publique, et y compris quand
 * aucun DSN n'est configuré — le garde `if (dsn)` n'empêchait que
 * l'initialisation, jamais le téléchargement.
 *
 * Le produit vise des artisans sur un téléphone, souvent en réseau incertain sur
 * un chantier : la page qui doit les convaincre ne peut pas porter 127 ko de
 * code d'observabilité avant d'afficher quoi que ce soit.
 *
 * Contrepartie assumée : les erreurs survenues dans les toutes premières
 * millisecondes, avant que le module asynchrone soit là, ne sont pas capturées.
 * C'est un compromis favorable — un incident manqué au chargement contre une
 * landing nettement plus légère pour tout le monde, à chaque visite.
 *
 * Skip-gracieux : sans `NEXT_PUBLIC_SENTRY_DSN`, le SDK n'est même pas demandé.
 * Le DSN client est **public** par nature (préfixe `NEXT_PUBLIC_`) — distinct du
 * DSN serveur, pour pouvoir n'activer que l'un ou l'autre.
 */
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

type TransitionHook = (href: string, navigationType: string) => void;

let captureTransition: TransitionHook | null = null;

if (dsn) {
  void import("@sentry/nextjs").then((Sentry) => {
    Sentry.init({
      dsn,
      environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
      tracesSampleRate: 0.1,
      sendDefaultPii: false,
    });
    captureTransition = Sentry.captureRouterTransitionStart as TransitionHook;
  });
}

/**
 * Instrumente les transitions de navigation de l'App Router. No-op tant que le
 * SDK n'est pas chargé, et sans DSN.
 */
export const onRouterTransitionStart: TransitionHook = (href, navigationType) => {
  captureTransition?.(href, navigationType);
};
