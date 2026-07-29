/**
 * Libellés des champs de formulaire — **purs et testables**.
 *
 * POURQUOI. Les actions renvoyaient à l'artisan deux choses illisibles :
 *
 *   • l'erreur de validation préfixée du NOM TECHNIQUE du champ —
 *     « adresse_complete: Required », « prix_mo_unitaire_ht: Expected number » ;
 *   • pire, l'erreur de base BRUTE — `return { error: error.message }` — donc
 *     des phrases comme « duplicate key value violates unique constraint ».
 *
 * La règle du projet est sans ambiguïté : aucun jargon technique visible par
 * l'artisan. Le détail part dans les logs et Sentry ; à l'écran, une phrase
 * qu'un plaquiste comprend et sur laquelle il peut agir.
 *
 * Un seul dictionnaire pour toute l'application : les noms de champs ne se
 * recoupent pas d'un formulaire à l'autre, et une source unique évite qu'un
 * écran traduise et l'autre non.
 */

/** Nom technique → libellé tel qu'il apparaît dans le formulaire. */
const LIBELLES: Record<string, string> = {
  // Profil / entreprise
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
  // Prestation du catalogue
  nom: "Nom de la prestation",
  categorie: "Catégorie",
  description: "Description",
  unite: "Unité",
  temps_minutes_par_unite: "Temps par unité",
  prix_mo_unitaire_ht: "Prix unitaire HT",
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
 * 14 chiffres sans espace », « Nom requis ») ; les messages par défaut de Zod,
 * en anglais, sont remplacés.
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

/**
 * Message unique pour un échec d'écriture en base. Le détail technique ne doit
 * jamais atteindre l'écran — il part dans les logs et Sentry via reportLoadError.
 */
export const ECHEC_ENREGISTREMENT =
  "L'enregistrement n'a pas abouti. Réessaie dans un moment.";
