import { Skeleton } from "@/components/ui/skeleton";

/**
 * Squelette d'écran, affiché pendant que le serveur prépare la page.
 *
 * POURQUOI. Sans frontière de chargement, Next bloque la navigation jusqu'à ce
 * que le rendu serveur soit prêt : l'artisan tape sur « Mes devis », et l'écran
 * reste figé sur la page précédente, sans le moindre signe. Sur un chantier en
 * 3G, ou pendant un ralentissement de la base, ça ne se lit pas comme « ça
 * charge » mais comme « l'appli est plantée » — et il tape à nouveau.
 *
 * Un squelette structuré, plutôt qu'un sablier : il montre la forme de ce qui
 * arrive, donc que quelque chose arrive.
 */
export function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Chargement en cours…</span>

      {/* En-tête : reprend le rythme de PageHeader. */}
      <div className="flex flex-col gap-5 border-b border-white/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full max-w-2xl">
          <Skeleton className="h-3 w-28 rounded-sm" />
          <Skeleton className="mt-3 h-9 w-3/5 rounded-sm" />
          <Skeleton className="mt-3 h-4 w-4/5 rounded-sm" />
        </div>
        <Skeleton className="h-11 w-40 shrink-0 rounded-sm" />
      </div>

      {/* Corps : quatre tuiles puis un panneau — la silhouette la plus courante
          des écrans du compagnon (tableau de bord, listes, catalogue). */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="product-panel rounded-sm border border-white/10 p-5">
            <Skeleton className="h-3 w-20 rounded-sm" />
            <Skeleton className="mt-3 h-7 w-24 rounded-sm" />
            <Skeleton className="mt-3 h-3 w-full rounded-sm" />
          </div>
        ))}
      </div>

      <div className="product-panel space-y-4 rounded-sm border border-white/10 p-5">
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-4 w-full rounded-sm" />
        ))}
      </div>
    </div>
  );
}
