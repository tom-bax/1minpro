// Règles TVA applicables aux travaux de bâtiment en France métropolitaine (2025)
// Sources légales :
//   - CGI art. 278-0 bis A  → 5,5 % (amélioration énergétique)
//   - CGI art. 279-0 bis    → 10 %  (rénovation logement >2 ans)
//   - CGI art. 278           → 20 %  (taux normal)

export type TvaRate = 5.5 | 10 | 20;

export type TypeBatiment =
  | "logement_existant" // achevé il y a plus de 2 ans → 10 % ou 5,5 %
  | "logement_neuf" // achevé il y a moins de 2 ans → 20 %
  | "local_professionnel"; // bureaux, commerces, entrepôts → 20 %

export type TypeTravaux =
  | "renovation_standard" // placo, cloisons, faux plafonds → 10 %
  | "amelioration_energetique" // isolation thermique éligible → 5,5 %
  | "construction_neuve"; // neuf → 20 %

export interface TvaContext {
  typeBatiment: TypeBatiment;
  typeTravaux: TypeTravaux;
  anneeConstruction?: number;
  dateDevis?: Date;
}

export interface TvaDecision {
  taux: TvaRate;
  justification: string;
  baseJuridique: string;
  alerteAttestationClient: boolean; // true = demander attestation TVA réduite
}

export function determineTvaRate(ctx: TvaContext): TvaDecision {
  const anneeRef = (ctx.dateDevis ?? new Date()).getFullYear();

  // ── Locaux professionnels → 20 % sans exception ───────────────────────────
  if (ctx.typeBatiment === "local_professionnel") {
    return {
      taux: 20,
      justification: "Locaux professionnels — taux normal obligatoire.",
      baseJuridique: "CGI art. 278",
      alerteAttestationClient: false,
    };
  }

  // ── Logement neuf (< 2 ans) → 20 % ───────────────────────────────────────
  if (ctx.typeBatiment === "logement_neuf") {
    return {
      taux: 20,
      justification:
        "Logement achevé depuis moins de 2 ans — taux normal obligatoire.",
      baseJuridique: "CGI art. 278",
      alerteAttestationClient: false,
    };
  }

  // Si l'année de construction est renseignée et < 2 ans, on corrige
  if (ctx.anneeConstruction && anneeRef - ctx.anneeConstruction < 2) {
    return {
      taux: 20,
      justification: `Logement achevé en ${ctx.anneeConstruction} (moins de 2 ans) — taux normal.`,
      baseJuridique: "CGI art. 278",
      alerteAttestationClient: false,
    };
  }

  // ── Logement existant > 2 ans ─────────────────────────────────────────────

  // Travaux d'amélioration énergétique → 5,5 %
  if (ctx.typeTravaux === "amelioration_energetique") {
    return {
      taux: 5.5,
      justification:
        "Travaux d'amélioration de la performance énergétique sur logement achevé depuis plus de 2 ans. " +
        "Le client doit fournir l'attestation TVA réduite (formulaire fiscal) avant le début des travaux.",
      baseJuridique: "CGI art. 278-0 bis A",
      alerteAttestationClient: true,
    };
  }

  // Rénovation standard → 10 %
  return {
    taux: 10,
    justification:
      "Travaux de rénovation sur logement achevé depuis plus de 2 ans.",
    baseJuridique: "CGI art. 279-0 bis",
    alerteAttestationClient: false,
  };
}

// ── Détection automatique des prestations éligibles au 5,5 % ─────────────────
// Mots-clés extraits de la liste officielle (CGI art. 278-0 bis A + BOI-TVA-LIQ-30-20-95)
const MOTS_CLES_ENERGETIQUES = [
  "isolation",
  "isolant",
  "doublage thermique",
  "complexe isolant",
  "laine de verre",
  "laine de roche",
  "polyuréthane",
  "polystyrène",
  "ite ",     // isolation thermique extérieure
  "iti ",     // isolation thermique intérieure
  "combles",
  "toiture-terrasse",
  "plancher bas",
] as const;

export function isPrestationEnergetique(designation: string): boolean {
  const lower = designation.toLowerCase();
  return MOTS_CLES_ENERGETIQUES.some((kw) => lower.includes(kw));
}

// ── Suggestion de taux TVA pour une ligne de devis ───────────────────────────
// Utilisée par le chatbot pour proposer le bon taux selon la désignation.
export function suggestTvaForDesignation(
  designation: string,
  contextBatiment: TypeBatiment
): TvaDecision {
  if (contextBatiment !== "logement_existant") {
    return determineTvaRate({
      typeBatiment: contextBatiment,
      typeTravaux: "renovation_standard",
    });
  }

  const typeTravaux = isPrestationEnergetique(designation)
    ? "amelioration_energetique"
    : "renovation_standard";

  return determineTvaRate({
    typeBatiment: "logement_existant",
    typeTravaux,
  });
}
