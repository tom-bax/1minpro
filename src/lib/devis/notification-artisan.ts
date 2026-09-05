/**
 * Qu'est-il advenu de la notification envoyée à l'artisan ? Règle **pure**.
 *
 * POURQUOI CE MODULE EXISTE. Quand un client accepte ou refuse un devis
 * partagé, `respondToDevis` prévient l'artisan par e-mail — au conditionnel.
 * Le résultat de l'envoi était **jeté** :
 *
 *   - `sendDevisDecisionEmail` renvoie `{ sent: false, error }` **sans lever**,
 *     donc le `try/catch` autour ne se déclenchait jamais pour une erreur du
 *     fournisseur : l'échec ne laissait aucune trace, nulle part ;
 *   - `agent_runs` enregistrait `status: "success"` quoi qu'il arrive.
 *
 * Un artisan jamais prévenu que son client vient d'accepter était donc
 * **indiagnostiquable** : ni lui ni nous n'avions le moindre indice. Or c'est
 * le message qui déclenche la facturation — le silence s'y paie en trésorerie.
 *
 * CE QUI NE CHANGE PAS. La notification reste « au mieux » : la décision du
 * client EST enregistrée, et il ne doit pas voir d'erreur parce que l'e-mail de
 * l'artisan n'est pas parti. On rend l'échec **visible**, pas bloquant.
 *
 * CINQ ISSUES, ET AUCUNE NE SE CONFOND. Elles n'appellent pas le même geste :
 * un profil illisible est une panne, une boîte non renseignée est une lacune du
 * profil, un service non configuré est un environnement incomplet.
 */

export type EtatNotification =
  | "envoyee"
  | "profil_illisible"
  | "sans_destinataire"
  | "service_absent"
  | "echouee";

/** Ce que rend `sendDevisDecisionEmail` (cf. `SendResult` dans `lib/email`). */
export interface ResultatEnvoi {
  sent: boolean;
  skipped?: boolean;
  error?: string;
}

export interface EntreeNotification {
  /**
   * La lecture du profil a-t-elle ABOUTI ? Une lecture en échec rend
   * `profile === null`, exactement comme un profil absent — et confondre les
   * deux ferait conclure « cet artisan n'a pas d'e-mail » sur une panne de base.
   */
  profilLu: boolean;
  destinataire: string | null | undefined;
  /** `null` quand l'envoi n'a même pas été tenté. */
  envoi: ResultatEnvoi | null;
}

export interface TraceNotification {
  etat: EtatNotification;
  /**
   * Ce qui part dans `agent_runs.error_message`. `null` quand tout s'est bien
   * passé : une trace posée sur un succès rendrait les vraies illisibles.
   */
  trace: string | null;
}

const PREFIXE = "notification artisan";

export function decrireNotification(entree: EntreeNotification): TraceNotification {
  if (!entree.profilLu) {
    return { etat: "profil_illisible", trace: `${PREFIXE} : profil illisible, aucun envoi tenté` };
  }
  if (!entree.destinataire) {
    return {
      etat: "sans_destinataire",
      trace: `${PREFIXE} : aucun e-mail professionnel au profil`,
    };
  }
  if (!entree.envoi) {
    // Destinataire connu, profil lu, et pourtant rien n'a été tenté : c'est un
    // défaut d'enchaînement dans l'appelant, pas une issue normale. Le dire.
    return { etat: "echouee", trace: `${PREFIXE} : envoi non tenté malgré un destinataire` };
  }
  if (entree.envoi.sent) return { etat: "envoyee", trace: null };
  if (entree.envoi.skipped) {
    return { etat: "service_absent", trace: `${PREFIXE} : service d'envoi non configuré` };
  }
  return {
    etat: "echouee",
    trace: `${PREFIXE} : ${entree.envoi.error ?? "échec sans motif rapporté"}`,
  };
}
