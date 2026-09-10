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

/**
 * Charge QUAND LE NAVIGATEUR EST AU REPOS, pas au montage.
 *
 * MESURÉ SUR LA PRODUCTION, en 4G médiocre (1,6 Mb/s, 150 ms de latence) :
 *
 *     page      Sentry chargé   Sentry bloqué   écart
 *     /         6,98 s          4,50 s          +2,48 s
 *     /login    7,04 s          4,53 s          +2,51 s
 *
 * Le module était déjà chargé en `import()` — donc non bloquant au sens strict.
 * Mais la requête partait AU MONTAGE et se disputait la bande passante avec
 * tout ce dont la page a besoin pour s'afficher. Sur un réseau de chantier,
 * 133 ko en concurrence coûtent deux secondes et demie à CHAQUE visite.
 *
 * `requestIdleCallback` déplace ce téléchargement APRÈS que la page est
 * utilisable. On ne perd aucune couverture — le SDK finit par arriver, y
 * compris sur `/login` et `/signup`, historiquement les plus cassés — on cesse
 * seulement de le faire passer avant l'artisan.
 *
 * `timeout` : un onglet jamais au repos (animation, arrière-plan) ne doit pas
 * retarder l'observabilité indéfiniment — au bout de 10 s on charge quand même.
 * Repli `setTimeout` pour Safari < 16.4, qui n'a pas `requestIdleCallback`.
 */
type PlanificateurRepos = (cb: () => void, options?: { timeout: number }) => void;

/**
 * ⚠️ `requestIdleCallback` SEUL NE SUFFIT PAS, et c'est contre-intuitif.
 *
 * Il mesure l'inactivité du PROCESSEUR, pas celle du réseau. Sur une connexion
 * lente — le cas qu'on veut justement traiter — le processeur est oisif pendant
 * qu'on attend les octets : il se déclenche donc tout de suite, et le chunk
 * repart concurrencer le chargement.
 *
 * Mesuré : première version avec `requestIdleCallback` seul → requête Sentry à
 * 332 ms, alors que le réseau ne se calmait qu'à 1412 ms. Le correctif ne
 * corrigeait rien ; seule la mesure l'a montré.
 *
 * On attend donc `load` — qui signale que les ressources initiales sont
 * arrivées — PUIS un moment de repos processeur.
 */
function apresLeChargement(faire: () => void) {
  if (typeof window === "undefined") return;

  const auRepos = () => {
    const ric = (window as unknown as { requestIdleCallback?: PlanificateurRepos })
      .requestIdleCallback;
    if (ric) ric(faire, { timeout: 10_000 });
    else setTimeout(faire, 1_000);
  };

  // `load` a pu se produire avant que ce module ne s'exécute : le vérifier,
  // sinon l'écouteur n'est jamais appelé et Sentry ne se charge JAMAIS.
  if (document.readyState === "complete") auRepos();
  else window.addEventListener("load", auRepos, { once: true });
}

if (dsn) {
  apresLeChargement(() => {
    void import("@sentry/nextjs").then((Sentry) => {
      Sentry.init({
        dsn,
        environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
        tracesSampleRate: 0.1,
        sendDefaultPii: false,
      });
      captureTransition = Sentry.captureRouterTransitionStart as TransitionHook;
    });
  });
}

/**
 * Instrumente les transitions de navigation de l'App Router. No-op tant que le
 * SDK n'est pas chargé, et sans DSN.
 */
export const onRouterTransitionStart: TransitionHook = (href, navigationType) => {
  captureTransition?.(href, navigationType);
};
