import type { PrestationCatalogue } from "@/types/catalogue";

/**
 * Filtre catalogue **contextuel** — ne passe au prompt que les prestations
 * pertinentes pour le chantier décrit, au lieu d'injecter tout le catalogue actif.
 *
 * Pourquoi : `formatCataloguePourPrompt()` injecte toutes les prestations à chaque
 * génération (~1000-1500 tokens pour 30 entrées) — coût silencieux, permanent,
 * proportionnel à la taille du catalogue. Un chantier mono-corps n'a pas besoin
 * des prestations hors-scope.
 *
 * Sécurité métier : filtre **conservateur** — si le catalogue est petit, si la
 * description est pauvre, ou si le filtre serait trop agressif, on repasse tout le
 * catalogue. Combiné à la règle 1 du prompt (« ne jamais inventer de prix »), le
 * risque qu'un prix manque est borné : le modèle signale la prestation absente
 * plutôt que d'improviser. Fonction **pure** → testable sans I/O.
 */

/** En dessous de ce nombre de prestations, l'injection est déjà bon marché → pas de filtre. */
const MIN_TO_FILTER = 10;
/** En dessous de ce nombre de résultats, on considère le filtre trop agressif → tout repasser. */
const MIN_KEEP = 2;
/** Longueur minimale d'un mot-clé retenu (évite « de », « le », « et »…). */
const MIN_KEYWORD_LEN = 4;

const STOPWORDS = new Set([
  "avec", "sans", "pour", "dans", "chez", "plus", "cette", "cettes", "leur", "leurs",
  "notre", "votre", "elle", "elles", "vous", "nous", "être", "sont", "faire", "faut",
  "tout", "tous", "toute", "toutes", "aussi", "chantier", "travaux", "client", "devis",
  "maison", "piece", "pieces", "salle", "mettre", "poser", "refaire",
]);

/** Normalise (minuscule, sans accents) pour un matching robuste. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

/** Racine grossière : retire le « s » du pluriel pour matcher « cloisons » ↔ « cloison ». */
function stem(word: string): string {
  return word.length > MIN_KEYWORD_LEN && word.endsWith("s") ? word.slice(0, -1) : word;
}

/** Extrait les mots-clés significatifs (dédupliqués, stemmés) d'une description. */
export function extractKeywords(text: string): string[] {
  return Array.from(
    new Set(
      normalize(text)
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= MIN_KEYWORD_LEN && !STOPWORDS.has(w))
        .map(stem)
    )
  );
}

/**
 * Restreint le catalogue aux prestations dont le nom/catégorie/description recoupe
 * un mot-clé de la description du chantier. Repasse tout si le filtre n'est pas sûr.
 */
export function filterPrestationsByContext(
  prestations: PrestationCatalogue[],
  description: string
): PrestationCatalogue[] {
  if (prestations.length <= MIN_TO_FILTER) return prestations;

  const keywords = extractKeywords(description);
  if (keywords.length === 0) return prestations;

  const filtered = prestations.filter((p) => {
    const hay = normalize(`${p.nom} ${p.categorie ?? ""} ${p.description ?? ""}`);
    return keywords.some((kw) => hay.includes(kw));
  });

  return filtered.length >= MIN_KEEP ? filtered : prestations;
}
