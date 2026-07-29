/**
 * Libellés des champs du profil — **purs et testables**.
 *
 * POURQUOI. L'enregistrement du profil renvoyait deux choses illisibles à
 * l'artisan :
 *
 *   • l'erreur de validation préfixée du NOM TECHNIQUE du champ —
 *     « adresse_complete: Required », « mediateur_url: Invalid url » ;
 *   • pire, l'erreur de base BRUTE — `return { error: error.message }` — donc
 *     des phrases comme « duplicate key value violates unique constraint ».
 *
 * La règle du projet est sans ambiguïté : aucun jargon technique visible par
 * l'artisan. Le détail part dans les logs et Sentry ; à l'écran, une phrase
 * qu'un plaquiste comprend et sur laquelle il peut agir.
 */

/** Nom technique → libellé tel qu'il apparaît dans le formulaire. */
const LIBELLES: Record<string, string> = {
  raison_sociale: "Raison sociale",
  siret: "SIRET",
  adresse_complete: "Adresse",
  telephone: "Téléphone",
  email_pro: "Email professionnel",
  taux_horaire: "Taux horaire",
  marge_materiaux_pct: "Marge sur matériaux",
  tva_default: "TVA par défaut",
  acompte_pct: "Acompte",
  delai_paiement_jours: "Délai de paiement",
  assurance_decennale: "Assurance décennale",
  certifications: "Certifications",
  mediateur_nom: "Médiateur",
  mediateur_url: "Lien du médiateur",
};

/** Libellé lisible d'un chemin de champ Zod (`["assurance_decennale","assureur"]`). */
export function libelleChamp(path: ReadonlyArray<PropertyKey>): string {
  const racine = path.find((p) => typeof p === "string") as string | undefined;
  if (!racine) return "Un champ";
  return LIBELLES[racine] ?? racine.replace(/_/g, " ");
}

/**
 * Message d'erreur de validation destiné à l'artisan.
 *
 * Le message du schéma est conservé quand il a été écrit pour lui (« SIRET :
 * 14 chiffres sans espace ») ; les messages par défaut de Zod, en anglais, sont
 * remplacés.
 */
export function messageValidation(
  path: ReadonlyArray<PropertyKey>,
  messageZod: string
): string {
  const libelle = libelleChamp(path);
  const parDefaut = /^(required|invalid|expected|too small|too big)/i.test(messageZod.trim());
  if (parDefaut) return `${libelle} : à compléter ou à corriger.`;
  return messageZod.includes(libelle) ? messageZod : `${libelle} : ${messageZod}`;
}
