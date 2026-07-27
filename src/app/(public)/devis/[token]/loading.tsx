import { Skeleton } from "@/components/ui/skeleton";

/**
 * Frontière de chargement du devis public.
 *
 * C'est le client de l'artisan qui attend ici, souvent depuis un lien reçu par
 * email et sur un réseau incertain. Un écran blanc pendant que le serveur
 * assemble le document se lit comme un lien cassé — et c'est l'artisan qui en
 * porte la responsabilité aux yeux de son client. Le squelette montre qu'un
 * document arrive, et reprend la mise en page claire de la page finale.
 */
export default function Loading() {
  return (
    <div
      className="lp-light min-h-screen bg-[#f4f1ea] px-4 py-8 text-[#172b3d] sm:py-12"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="mx-auto w-full max-w-3xl">
        <span className="sr-only">Chargement du devis…</span>
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="border-b border-border px-5 py-5 sm:px-6">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-3 h-7 w-2/3" />
            <Skeleton className="mt-2 h-4 w-1/3" />
          </div>
          <div className="space-y-3 px-5 py-5 sm:px-6">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-5 w-full" />
            ))}
          </div>
          <div className="flex justify-end border-t border-border px-5 py-5 sm:px-6">
            <Skeleton className="h-16 w-full max-w-xs" />
          </div>
        </div>
      </div>
    </div>
  );
}
