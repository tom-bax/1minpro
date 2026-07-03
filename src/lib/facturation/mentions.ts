/**
 * Mentions légales obligatoires d'une facture (France). Fonction **pure** :
 * prend les infos artisan/facture, renvoie les mentions à afficher sur le PDF.
 * Centralisé et testé pour ne pas oublier une mention réglementaire.
 */

export interface MentionsInput {
  siret?: string | null;
  tvaIntracom?: string | null;
  franchiseTva?: boolean; // artisan en franchise en base (art. 293 B CGI)
  assuranceDecennale?: string | null;
  mediateurNom?: string | null;
  mediateurUrl?: string | null;
  delaiPaiementJours?: number | null;
}

/** Mention de pénalités de retard — obligatoire entre professionnels et recommandée partout. */
export const MENTION_PENALITES =
  "En cas de retard de paiement, application de pénalités au taux de 3 fois le taux d'intérêt légal, " +
  "et indemnité forfaitaire pour frais de recouvrement de 40 €.";

/** Construit la liste des mentions légales à imprimer sur la facture. */
export function buildMentionsLegales(input: MentionsInput): string[] {
  const m: string[] = [];

  if (input.siret) m.push(`SIRET : ${input.siret}`);

  if (input.franchiseTva) {
    // Obligatoire pour les auto-entrepreneurs / franchise en base.
    m.push("TVA non applicable, art. 293 B du CGI.");
  } else if (input.tvaIntracom) {
    m.push(`N° TVA intracommunautaire : ${input.tvaIntracom}`);
  }

  if (input.assuranceDecennale) {
    m.push(`Assurance décennale : ${input.assuranceDecennale}`);
  }

  const delai = input.delaiPaiementJours ?? 30;
  m.push(`Paiement à ${delai} jours à réception de facture.`);
  m.push(MENTION_PENALITES);

  if (input.mediateurNom) {
    const url = input.mediateurUrl ? ` (${input.mediateurUrl})` : "";
    m.push(`Médiateur de la consommation : ${input.mediateurNom}${url}`);
  }

  return m;
}
