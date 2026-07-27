import { PageSkeleton } from "@/components/app/page-skeleton";

/**
 * Frontière de chargement de tout le compagnon (`/app/**`).
 *
 * Placée au niveau du segment `app`, elle couvre le tableau de bord et tous les
 * écrans imbriqués qui n'ont pas la leur : dès qu'une navigation part, l'artisan
 * voit immédiatement la forme de l'écran qui arrive, au lieu d'un écran figé sur
 * la page précédente.
 */
export default function Loading() {
  return <PageSkeleton />;
}
