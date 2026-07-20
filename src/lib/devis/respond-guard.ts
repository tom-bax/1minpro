import { isShareValid } from "./share";
import { isStatutFinal } from "./statuts";

/**
 * Garde-fou **pur** de la réponse client à un devis partagé (acceptation/refus).
 *
 * Extrait de l'action serveur `respondToDevis` pour rendre testable un chemin
 * **juridiquement critique** : l'acceptation signée (« Bon pour accord », art.
 * 1367 C. civ.) et l'**immuabilité** d'un devis déjà décidé. L'action garde la
 * responsabilité I/O (lecture DB, écriture, notification) ; ce module tranche la
 * décision à partir de l'état du devis.
 */

export type ClientResponseAction = "accept" | "refuse";

export type ClientResponseDecision =
  | { ok: true; statut: "accepte"; signature: string }
  | { ok: true; statut: "refuse"; signature: null }
  | { ok: false; error: string; code: "validation" | "expired" | "already" };

/** Longueur minimale d'une signature « Bon pour accord » (nom complet). */
export const MIN_SIGNATURE_LENGTH = 2;

/**
 * Décide si un client peut répondre à un devis, et sous quelle forme.
 *
 * Ordre des contrôles (identique à l'action historique) :
 *   1. signature obligatoire pour accepter,
 *   2. lien non expiré,
 *   3. devis non déjà décidé (accepté/refusé = terminal).
 *
 * @returns décision `ok:true` (statut cible + signature normalisée) ou `ok:false`
 *          avec message client-friendly et `code` machine-lisible.
 */
export function evaluateClientResponse(params: {
  action: ClientResponseAction;
  signature?: string | null;
  statut: string | null | undefined;
  shareExpiresAt: string | null | undefined;
  now?: Date;
}): ClientResponseDecision {
  const { action, statut, shareExpiresAt, now } = params;
  const signature = (params.signature ?? "").trim();

  if (action === "accept" && signature.length < MIN_SIGNATURE_LENGTH) {
    return {
      ok: false,
      error:
        "Merci d'indiquer votre nom complet pour valider la signature « Bon pour accord ».",
      code: "validation",
    };
  }

  if (!isShareValid(shareExpiresAt, now)) {
    return {
      ok: false,
      error:
        "Ce lien a expiré. Contactez votre artisan pour en recevoir un nouveau.",
      code: "expired",
    };
  }

  if (isStatutFinal(statut)) {
    return {
      ok: false,
      error:
        statut === "accepte"
          ? "Ce devis a déjà été accepté."
          : "Ce devis a déjà été refusé.",
      code: "already",
    };
  }

  return action === "accept"
    ? { ok: true, statut: "accepte", signature }
    : { ok: true, statut: "refuse", signature: null };
}
