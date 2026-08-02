/**
 * Historique de conversation envoyé au modèle — **pur et testable**.
 *
 * `history.slice(-AI_CHAT_MAX_HISTORY)` coupe le début d'une conversation
 * longue, ce qui est nécessaire (coût, fenêtre de contexte) mais était fait
 * SANS LE DIRE. Le modèle recevait une conversation qui semblait complète et
 * commençait au milieu : il répond alors avec assurance à « remets comme tout à
 * l'heure » ou « annule ce qu'on vient de faire » en ignorant précisément la
 * partie qui manque — et propose de refaire une modification déjà annulée.
 *
 * L'artisan, lui, voit tout son historique à l'écran : rien ne lui indique que
 * l'assistant n'a pas la même mémoire que lui. Le décalage passe donc pour de
 * l'incompétence de l'outil.
 *
 * On garde la coupe, on ajoute l'aveu. Même règle que partout ailleurs ici : ne
 * jamais laisser croire qu'on sait quand on ne sait pas.
 */

export interface MessageHistorique {
  role: "user" | "assistant";
  content: string;
}

export interface HistoriqueLimite<T> {
  /** Les derniers messages, au plus `max`. */
  messages: T[];
  /** Nombre d'échanges antérieurs écartés. `0` quand rien n'a été coupé. */
  tronques: number;
}

export function limiterHistorique<T>(messages: T[], max: number): HistoriqueLimite<T> {
  if (max <= 0) return { messages: [], tronques: messages.length };
  const tronques = Math.max(0, messages.length - max);
  return { messages: tronques > 0 ? messages.slice(-max) : messages, tronques };
}

/**
 * Ce qu'on ajoute au contexte du modèle quand la conversation a été coupée.
 *
 * Formulé pour le modèle, pas pour l'artisan : il doit savoir qu'il lui manque
 * quelque chose ET quoi faire de cette ignorance — demander plutôt qu'inventer.
 * `null` quand rien n'a été écarté, pour ne pas polluer le contexte inutilement.
 */
export function mentionHistoriqueTronque(tronques: number): string | null {
  if (tronques <= 0) return null;
  return (
    `\n\n## CONVERSATION PARTIELLE\n\n` +
    `Les ${tronques} premiers messages de cette conversation ne te sont pas transmis. ` +
    `Si l'artisan fait référence à un échange que tu ne vois pas (« comme tout à l'heure », ` +
    `« reviens en arrière »), demande-lui de préciser au lieu de supposer.`
  );
}
