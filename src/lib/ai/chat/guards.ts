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

/** Le nom de l'outil de recherche, seul outil en LECTURE du chat. */
export const OUTIL_RECHERCHE = "search_catalog";

/**
 * Faut-il rendre au modèle le résultat de sa recherche et le laisser reprendre ?
 *
 * `search_catalog` était un cul-de-sac : le modèle l'appelait — sa description
 * lui dit « chercher AVANT d'inventer un prix » — et la réponse ne lui revenait
 * jamais. Le tour se terminait sur une recherche sans résultat, aucune
 * modification n'était produite, et l'artisan qui venait de demander « ajoute
 * une cloison BA13 » ne voyait ni changement ni erreur.
 *
 * On ne poursuit que si le tour ne contient QUE des recherches : dès que le
 * modèle propose une modification, il a tranché, et c'est elle qui compte.
 */
export function doitPoursuivreRecherche(
  outilsAppeles: ReadonlyArray<{ name: string }>,
  tour: number,
  maxTours: number,
  tempsDisponible: boolean
): boolean {
  if (outilsAppeles.length === 0) return false; // réponse finale : rien à rendre
  if (!outilsAppeles.every((o) => o.name === OUTIL_RECHERCHE)) return false;
  if (tour >= maxTours) return false;
  // Coupé par la plateforme faute de temps, le chat rendrait une erreur brute
  // au lieu du message prévu : mieux vaut répondre avec ce qu'on a.
  return tempsDisponible;
}

/**
 * Ce que lit l'artisan quand le modèle n'a rien écrit lui-même.
 *
 * Le repli était `toolOps.length > 0 ? "J'ai analysé ta demande. Voici ce que je
 * propose :" : ""`. Deux impasses : une recherche restée sans suite annonçait
 * une proposition inexistante, et un tour sans outil ni texte affichait une
 * bulle d'assistant VIDE. Dans les deux cas l'artisan reste devant un chat qui
 * a l'air d'avoir répondu, sans rien à faire de la réponse.
 */
export function replyChat(
  texteModele: string,
  aModification: boolean,
  aRecherche: boolean
): string {
  const texte = texteModele.trim();
  if (texte) return texte;
  if (aModification) return "J'ai analysé ta demande. Voici ce que je propose :";
  if (aRecherche) {
    return (
      "J'ai cherché dans ton catalogue mais je n'ai pas de modification à te proposer. " +
      "Précise la prestation et la quantité (ex. « ajoute 12 m² de cloison BA13 »)."
    );
  }
  return "Je n'ai pas saisi ta demande. Reformule-la en une phrase — par exemple « remplace le placo standard par de l'hydrofuge ».";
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
