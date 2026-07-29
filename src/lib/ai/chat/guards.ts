/**
 * Garde-fous du chatbot de modification — **purs et testables**.
 *
 * Le chat modifie un devis déjà enregistré : c'est la seule surface où l'IA
 * ÉCRIT dans un document que l'artisan enverra à son client. Elle avait pourtant
 * hérité d'aucun des garde-fous posés ailleurs.
 */

/**
 * Numéro de la prochaine version du devis, ou `null` si la dernière version n'a
 * pas pu être lue.
 *
 * `(lastVersion?.version_num ?? 0) + 1` transformait une lecture en échec en
 * « aucune version » : la nouvelle version repartait à 1 et écrasait l'historique
 * de modifications — celui-là même qui permet de savoir ce que l'IA a changé.
 */
export function nextVersionNumber(
  lastVersionNum: number | null | undefined,
  error: unknown
): number | null {
  if (error) return null;
  if (lastVersionNum === null || lastVersionNum === undefined) return 1;
  if (!Number.isInteger(lastVersionNum) || lastVersionNum < 0) return null;
  return lastVersionNum + 1;
}

/**
 * Message à afficher pour une réponse du chat qui n'est pas un succès.
 *
 * Le client faisait `await res.json()` sans regarder `res.ok` : un 402 (quota
 * freemium atteint) ou un 429 (limite IA) produisait une bulle d'assistant VIDE.
 * Tous les messages soignés du serveur étaient donc invisibles — l'artisan
 * voyait le chat « ne rien répondre » et réessayait.
 */
export function chatErrorMessage(status: number, payload: unknown): string {
  const fromServer =
    payload && typeof payload === "object" && "error" in payload
      ? (payload as { error?: unknown }).error
      : null;
  if (typeof fromServer === "string" && fromServer.trim()) return fromServer;

  // Repli quand le corps n'est pas exploitable (500 HTML, coupure…).
  if (status === 401) return "Ta session a expiré. Reconnecte-toi pour continuer.";
  if (status === 404) return "Ce devis n'est plus accessible.";
  return "L'assistant n'a pas pu répondre. Réessaie dans un moment.";
}
