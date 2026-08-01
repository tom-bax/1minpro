import { extractKeywords, normalize } from "@/lib/ai/catalogue-filter";

/**
 * Recherche d'une prestation dans le catalogue de l'artisan — **pure et testable**.
 *
 * POURQUOI CE MODULE EXISTE. L'outil `search_catalog` du chat cherchait par
 * `nom.toLowerCase().includes(query)`. Trois façons de ne rien trouver alors que
 * la prestation existe :
 *
 *  - **les accents** : « pieces humides » ne trouvait pas « Cloison hydrofuge
 *    (pièces humides) » ;
 *  - **la requête entière** : « cloison placo BA13 » ne trouvait pas « Cloison
 *    BA13 sur ossature », faute d'être une sous-chaîne exacte ;
 *  - **le pluriel** : « joints » ne trouvait pas « Bande à joint ».
 *
 * Or la consigne donnée au modèle est « chercher AVANT d'inventer un prix ».
 * Une recherche qui rend vide le convainc que la prestation n'est pas au
 * catalogue — et le voilà à chiffrer hors des prix de l'artisan, c'est-à-dire à
 * défaire la seule promesse du produit.
 */

/** Nombre de résultats rendus au modèle. Assez pour choisir, pas de quoi noyer. */
export const MAX_RESULTATS_RECHERCHE = 5;

/** Ce dont la recherche a besoin — un sous-ensemble de `PrestationCatalogue`. */
export interface PrestationRecherchable {
  nom: string;
  categorie?: string | null;
  description?: string | null;
}

/** Un mot trouvé dans le nom pèse plus que le même mot dans la description. */
const POIDS_NOM = 2;
const POIDS_CONTEXTE = 1;
/** Une requête reprise telle quelle dans le nom prime sur tout assemblage de mots. */
const BONUS_EXPRESSION_EXACTE = 5;

export interface ResultatRecherche<T> {
  /** Les meilleures correspondances, au plus `limite`. */
  resultats: T[];
  /**
   * Nombre TOTAL de correspondances, troncature comprise.
   *
   * Sans lui, le modèle prend cinq résultats pour la totalité du catalogue et
   * conclut à tort qu'une prestation manque. Avec, il peut préciser sa requête.
   */
  total: number;
}

/**
 * Classe les prestations par pertinence pour `query`.
 *
 * Le tri est **déterministe** (score, puis nom) : deux recherches identiques
 * rendent le même ordre, sans quoi le modèle verrait la même demande aboutir un
 * coup sur deux.
 */
export function rechercherPrestations<T extends PrestationRecherchable>(
  prestations: T[],
  query: string,
  limite: number = MAX_RESULTATS_RECHERCHE
): ResultatRecherche<T> {
  const requeteNormalisee = normalize(query).trim();
  if (!requeteNormalisee) return { resultats: [], total: 0 };

  // Sur une requête trop courte ou faite de mots vides (« mur », « pour le
  // mur »), il ne reste aucun mot-clé : on retombe sur la sous-chaîne, plutôt
  // que de rendre vide une recherche parfaitement légitime.
  const motsCles = extractKeywords(query);
  const termes = motsCles.length > 0 ? motsCles : [requeteNormalisee];

  const notes = prestations
    .map((p) => ({ p, score: noter(p, termes, requeteNormalisee) }))
    .filter((n) => n.score > 0)
    .sort((a, b) => b.score - a.score || a.p.nom.localeCompare(b.p.nom, "fr"));

  return { resultats: notes.slice(0, limite).map((n) => n.p), total: notes.length };
}

function noter(p: PrestationRecherchable, termes: string[], requete: string): number {
  const nom = normalize(p.nom);
  const contexte = normalize(`${p.categorie ?? ""} ${p.description ?? ""}`);

  let score = nom.includes(requete) ? BONUS_EXPRESSION_EXACTE : 0;
  for (const terme of termes) {
    if (nom.includes(terme)) score += POIDS_NOM;
    else if (contexte.includes(terme)) score += POIDS_CONTEXTE;
  }
  return score;
}

/**
 * Ce que le modèle lit quand il a cherché — le tool_result, en clair.
 *
 * Le silence n'est pas une réponse : « aucune correspondance » doit être dit
 * explicitement, faute de quoi le modèle comble le vide en inventant un prix.
 */
export function formatterResultatRecherche(
  query: string,
  resultats: Array<{ nom: string; prix: string; unite: string }>,
  total: number
): string {
  if (total === 0) {
    return (
      `Aucune prestation du catalogue ne correspond à « ${query} ». ` +
      `Ne propose pas de prix inventé : dis-le à l'artisan et propose-lui d'ajouter cette prestation à son catalogue.`
    );
  }

  const lignes = resultats.map((r) => `- ${r.nom} — ${r.prix} / ${r.unite}`).join("\n");
  const reste = total - resultats.length;
  const suite =
    reste > 0
      ? `\n(${reste} autre${reste > 1 ? "s" : ""} correspondance${reste > 1 ? "s" : ""} non affichée${reste > 1 ? "s" : ""} — précise ta recherche si aucune de ces prestations ne convient.)`
      : "";

  return `${total} prestation${total > 1 ? "s" : ""} du catalogue pour « ${query} » :\n${lignes}${suite}`;
}
