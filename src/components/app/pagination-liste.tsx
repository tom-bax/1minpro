import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formaterNombre } from "@/lib/liste-totaux";
import type { Pagination } from "@/lib/pagination";

/**
 * Navigation entre les pages d'une liste.
 *
 * POURQUOI CE COMPOSANT EXISTE. Le total affiché est devenu exact, et la
 * troncature annoncée — mais un artisan à 1 240 devis ne pouvait toujours pas
 * ATTEINDRE les 240 plus anciens. Une information honnête sur une donnée hors
 * de portée reste une donnée hors de portée.
 *
 * Trois choix, et leurs raisons :
 *
 * **Des liens, pas des boutons.** La page vit dans l'URL : elle se partage, se
 * met en favori, et survit à un retour arrière. Sur un chantier, avec une
 * connexion qui saute, c'est la différence entre « je retrouve où j'en étais »
 * et « je recommence ». Un lien fonctionne aussi avant que le JavaScript soit
 * chargé.
 *
 * **Rien du tout quand il n'y a qu'une page.** L'écran d'un artisan qui a
 * douze devis ne doit pas s'encombrer d'une commande sans objet.
 *
 * **La position est écrite en toutes lettres**, pas seulement « page 2 » :
 * « devis 1 001 à 1 240 sur 1 240 » dit à la fois où l'on est et ce qui reste.
 */
export function PaginationListe({
  pagination,
  chemin,
  nom,
}: {
  pagination: Pagination;
  /** Chemin de la page, sans paramètre — ex. `/app/devis`. */
  chemin: string;
  /** Nom de l'objet listé, au pluriel — ex. « devis », « factures ». */
  nom: string;
}) {
  if (!pagination.necessaire) return null;

  const { page, pages, debutAffiche, finAffiche, precedente, suivante } = pagination;
  const lien = (n: number) => (n === 1 ? chemin : `${chemin}?page=${n}`);

  // `min-h-11` = 44 px : la cible tactile confortable, celle que la
  // vérification d'interface mesure à 375 px.
  const commande =
    "inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border px-4 py-2 " +
    "text-sm font-semibold text-foreground transition-colors hover:bg-muted " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-signal)]";
  const inerte =
    "inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border/50 px-4 py-2 " +
    "text-sm font-semibold text-muted-foreground/50";

  return (
    <nav
      aria-label={`Pages de la liste des ${nom}`}
      className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-sm text-muted-foreground">
        {nom.charAt(0).toUpperCase() + nom.slice(1)}{" "}
        <strong className="font-semibold text-foreground">
          {formaterNombre(debutAffiche)} à {formaterNombre(finAffiche)}
        </strong>{" "}
        · page {page} sur {pages}
      </p>

      <div className="flex items-center gap-2">
        {precedente === null ? (
          <span className={inerte} aria-hidden="true">
            <ChevronLeft className="h-4 w-4" />
            Précédents
          </span>
        ) : (
          <Link href={lien(precedente)} rel="prev" className={commande}>
            <ChevronLeft className="h-4 w-4" />
            Précédents
          </Link>
        )}

        {suivante === null ? (
          <span className={inerte} aria-hidden="true">
            Suivants
            <ChevronRight className="h-4 w-4" />
          </span>
        ) : (
          <Link href={lien(suivante)} rel="next" className={commande}>
            Suivants
            <ChevronRight className="h-4 w-4" />
          </Link>
        )}
      </div>
    </nav>
  );
}
