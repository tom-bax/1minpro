/**
 * Numérotation des devis — **pure et testable**.
 *
 * Pendant que les FACTURES tirent leur séquence d'une fonction Postgres atomique
 * (`next_facture_numero`, migration 005) protégée par un index unique, les DEVIS
 * numérotent depuis un `count(*)` applicatif. Ce module isole la règle qui rend
 * ce comptage sûr : **un compteur qu'on n'a pas pu lire ne numérote pas**.
 *
 * Sans ça, un `count` en échec vaut `null`, la séquence repart à 1, et l'artisan
 * envoie à son client un `DEV-AAAA-001` en double. Aucun garde-fou en base ne le
 * rattrape : `devis.numero` n'a pas d'index unique.
 *
 * Pendant du `formatFactureNumero` de `lib/facturation/numerotation.ts`.
 */

/** Construit un numéro de devis affichable à partir d'une année et d'une séquence. */
export function formatDevisNumero(annee: number, sequence: number): string {
  return `DEV-${annee}-${String(sequence).padStart(3, "0")}`;
}

/**
 * Séquence à attribuer au prochain devis, ou `null` si le compteur est
 * inexploitable — auquel cas l'appelant doit renoncer, jamais deviner.
 *
 * @param count  résultat du `count: "exact"` (null si la requête a échoué)
 * @param error  erreur éventuelle de cette même requête
 */
export function nextDevisSequence(
  count: number | null | undefined,
  error: unknown
): number | null {
  if (error) return null;
  if (typeof count !== "number" || !Number.isFinite(count) || count < 0) return null;
  return count + 1;
}

/**
 * Ce qu'on fait du retour de `next_devis_numero` (migration 007).
 *
 *   • `numero` — la fonction a répondu : numéro atomique, aucune course possible.
 *   • `repli`  — la fonction N'EXISTE PAS encore (migration non appliquée) : on
 *                retombe sur le comptage applicatif, qui reste correct hors
 *                simultanéité stricte. Le produit ne doit pas cesser de
 *                fonctionner parce qu'une migration attend.
 *   • `refus`  — vraie panne : on ne devine pas un numéro (cf. le défaut fermé
 *                plus haut — un compteur illisible ne numérote pas).
 */
export type RpcNumeroIssue =
  | { kind: "numero"; numero: string }
  | { kind: "repli" }
  | { kind: "refus" };

/**
 * Codes signalant une fonction absente du schéma :
 *   • `PGRST202` — PostgREST ne la trouve pas dans son cache de schéma ;
 *   • `42883`    — `undefined_function` côté Postgres.
 */
const CODES_FONCTION_ABSENTE = new Set(["PGRST202", "42883"]);

export function interpretRpcNumero(data: unknown, error: unknown): RpcNumeroIssue {
  if (!error) {
    return typeof data === "string" && data.trim()
      ? { kind: "numero", numero: data.trim() }
      : { kind: "refus" };
  }

  const e = error as { code?: unknown; message?: unknown };
  const code = typeof e.code === "string" ? e.code : "";
  const message = typeof e.message === "string" ? e.message.toLowerCase() : "";

  // Le filet de sécurité textuel couvre les variantes de formulation selon la
  // version de PostgREST, sans dépendre uniquement du code.
  const absente =
    CODES_FONCTION_ABSENTE.has(code) ||
    (message.includes("next_devis_numero") &&
      (message.includes("could not find") ||
        message.includes("does not exist") ||
        message.includes("schema cache")));

  return absente ? { kind: "repli" } : { kind: "refus" };
}
