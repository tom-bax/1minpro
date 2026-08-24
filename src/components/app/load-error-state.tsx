"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { RotateCcw, CloudOff } from "lucide-react";

type LoadErrorStateProps = {
  /** Ce qui n'a pas pu être chargé, au pluriel et dans les mots de l'artisan. */
  quoi: string;
};

/**
 * Échec de CHARGEMENT — à ne jamais confondre avec un état vide.
 *
 * Quand une requête échoue, `data` vaut `null` : traité comme « aucune donnée »,
 * l'écran annonce « Aucun devis » ou « Catalogue vide » à un artisan qui a des
 * dizaines de devis et toute sa grille tarifaire. Ce n'est pas seulement faux,
 * c'est alarmant — et ça pousse au geste destructeur : réimporter un catalogue
 * qu'on croit perdu, c'est le dupliquer.
 *
 * D'où un état distinct, qui dit ce qui s'est passé et rassure explicitement sur
 * les données. Aucun détail technique à l'écran : il part dans les logs et Sentry.
 */
export function LoadErrorState({ quoi }: LoadErrorStateProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <section className="product-panel relative overflow-hidden rounded-sm border border-dashed border-white/25 px-5 py-12 text-center sm:px-10 sm:py-16">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-[var(--brand-signal)]" />
      <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-sm border border-[var(--brand-signal)]/50 bg-[var(--brand-signal)]/10 text-[var(--brand-signal-texte)]">
        <CloudOff className="h-6 w-6" strokeWidth={2.2} />
      </div>
      <h2 className="font-display text-xl font-bold tracking-tight text-foreground">
        Impossible d’afficher {quoi} pour l’instant
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
        La connexion à tes données n’a pas abouti. <strong className="text-foreground">Rien n’est
        perdu</strong> — c’est l’affichage qui a échoué, pas tes données. Réessaie dans un instant.
      </p>
      <div className="mt-6 flex justify-center">
        <button
          type="button"
          onClick={() => startTransition(() => router.refresh())}
          disabled={pending}
          className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-white/25 px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-white/[0.06] disabled:opacity-60"
        >
          <RotateCcw className={pending ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
          {pending ? "Nouvel essai…" : "Réessayer"}
        </button>
      </div>
    </section>
  );
}
