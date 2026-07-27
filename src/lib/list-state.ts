import * as Sentry from "@sentry/nextjs";

/**
 * Les trois états d'une liste chargée depuis la base — **pur et testable**.
 *
 * Le piège que ce module ferme : `const { data } = await supabase...` met `data`
 * à `null` aussi bien quand la table est vide que quand la requête a ÉCHOUÉ.
 * Tester `!data?.length` confond donc les deux, et l'écran annonce « Aucun devis »
 * ou « Catalogue vide » à un artisan dont les données sont intactes.
 *
 * Une erreur n'est pas un état vide. Elle ne doit jamais en prendre l'apparence.
 */
export type ListState = "error" | "empty" | "ready";

export function listState(
  error: unknown,
  rows: readonly unknown[] | null | undefined
): ListState {
  if (error) return "error";
  if (!rows || rows.length === 0) return "empty";
  return "ready";
}

/**
 * Journalise un échec de chargement — logs + Sentry, **jamais à l'écran**.
 *
 * L'artisan ne doit voir aucun message d'API brut ni nom de table : il voit un
 * état actionnable en français, le détail technique reste pour le diagnostic.
 * `kind: "load"` distingue ces incidents de lecture des erreurs applicatives.
 */
export function reportLoadError(feature: string, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[${feature}] chargement échoué:`, message);
  Sentry.captureException(
    error instanceof Error ? error : new Error(`${feature}: ${message}`),
    { tags: { feature, kind: "load" } }
  );
}
