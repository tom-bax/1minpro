/**
 * Aptitude d'un profil artisan à produire un **PDF de devis conforme** (FR).
 *
 * Extrait de la route `/api/pdf/[devisId]` pour rendre testable le garde-fou.
 * Contrat de **comportement préservé** : seul le **SIRET** bloque la génération
 * (mention obligatoire identifiant l'entreprise). Les autres mentions
 * légalement attendues sur un devis artisan — raison sociale, adresse,
 * assurance décennale (art. 1792 C. civ.), médiateur de la consommation
 * (art. L.612-1 C. conso.) — sont remontées en **warnings non bloquants** :
 * le PDF se génère mais il est incomplet, ce qui permet d'alerter l'artisan
 * sans casser un flux existant.
 */

export interface PdfArtisanProfile {
  siret?: string | null;
  raison_sociale?: string | null;
  adresse_complete?: string | null;
  assurance_decennale?: { assureur?: string | null } | null;
  mediateur_nom?: string | null;
}

/** Champs légaux recommandés (hors SIRET) dont l'absence dégrade le PDF. */
export type PdfLegalField =
  | "raison_sociale"
  | "adresse_complete"
  | "assurance_decennale"
  | "mediateur";

export type PdfReadiness =
  | { ok: true; warnings: PdfLegalField[] }
  | { ok: false; error: string };

/** Message renvoyé quand le SIRET manque — identique à l'historique de la route. */
export const PDF_SIRET_MISSING_ERROR =
  "SIRET manquant dans le profil — complète tes informations avant de générer un PDF.";

function filled(v: unknown): boolean {
  return typeof v === "string" && v.trim().length > 0;
}

/**
 * Évalue si un profil peut générer un PDF, et ce qui manque légalement.
 *
 * @returns `ok:false` (bloquant) si le SIRET manque ; sinon `ok:true` avec la
 *          liste des mentions légales absentes (`warnings`, non bloquantes).
 */
export function assessPdfReadiness(
  profile: PdfArtisanProfile | null | undefined
): PdfReadiness {
  if (!profile || !filled(profile.siret)) {
    return { ok: false, error: PDF_SIRET_MISSING_ERROR };
  }

  const warnings: PdfLegalField[] = [];
  if (!filled(profile.raison_sociale)) warnings.push("raison_sociale");
  if (!filled(profile.adresse_complete)) warnings.push("adresse_complete");
  if (!filled(profile.assurance_decennale?.assureur)) warnings.push("assurance_decennale");
  if (!filled(profile.mediateur_nom)) warnings.push("mediateur");

  return { ok: true, warnings };
}
