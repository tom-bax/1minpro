import { z } from "zod";

export const UNITES = ["m²", "ml", "u", "forfait", "h", "m³", "kg"] as const;
export const TVA_RATES = [5.5, 10, 20] as const;

export const LigneDevisSchema = z.object({
  description: z.string().min(1),
  quantite: z.number().positive(),
  unite: z.enum(UNITES),
  prix_unitaire_ht: z.number().nonnegative(),
  tva: z.union([z.literal(5.5), z.literal(10), z.literal(20)]),
  total_ht: z.number().nonnegative(),
});

export const DevisContenuSchema = z.object({
  titre: z.string().min(1),
  description_travaux: z.string(),
  lignes: z.array(LigneDevisSchema).min(1),
  total_ht: z.number().nonnegative(),
  total_tva: z.number().nonnegative(),
  total_ttc: z.number().nonnegative(),
  conditions: z.string().optional(),
  delai_realisation: z.string().optional(),
  validite_jours: z.number().int().positive().default(30),
});

export type LigneDevis = z.infer<typeof LigneDevisSchema>;
export type DevisContenu = z.infer<typeof DevisContenuSchema>;

/** Nombre maximum de lignes acceptées dans une sortie IA (garde-fou anti-abus). */
export const MAX_LIGNES_DEVIS = 100;

/**
 * Sortie brute de l'outil `create_devis` renvoyée par le modèle, **avant** calcul
 * serveur des totaux. Validée à l'exécution (Zod) pour ne jamais chiffrer un devis
 * à partir de valeurs aberrantes (prix négatif, TVA hors barème, quantité nulle).
 * Les `total_*` ne sont volontairement PAS acceptés : ils sont recalculés serveur.
 */
export const DevisToolOutputSchema = z.object({
  titre: z.string().min(1),
  description_travaux: z.string(),
  lignes: z.array(LigneDevisSchema.omit({ total_ht: true })).min(1).max(MAX_LIGNES_DEVIS),
  conditions: z.string().optional(),
  delai_realisation: z.string().optional(),
  validite_jours: z.number().int().positive().optional(),
});

export type DevisToolOutput = z.infer<typeof DevisToolOutputSchema>;

// Outil Anthropic (input schema for tool_use)
export const ANTHROPIC_TOOL_INPUT_SCHEMA = {
  type: "object" as const,
  properties: {
    titre: {
      type: "string",
      description: "Titre court du devis (ex: 'Réfection salle de bain')",
    },
    description_travaux: {
      type: "string",
      description: "Description synthétique des travaux",
    },
    lignes: {
      type: "array",
      description: "Postes du devis, du plus général au plus détaillé",
      items: {
        type: "object",
        properties: {
          description: { type: "string" },
          quantite: { type: "number" },
          unite: {
            type: "string",
            enum: UNITES,
          },
          prix_unitaire_ht: {
            type: "number",
            description: "Prix unitaire HT en euros",
          },
          tva: {
            type: "number",
            enum: TVA_RATES,
            description:
              "Taux TVA : 5.5 (énergie), 10 (rénovation), 20 (neuf/électroménager)",
          },
        },
        required: [
          "description",
          "quantite",
          "unite",
          "prix_unitaire_ht",
          "tva",
        ],
      },
    },
    conditions: {
      type: "string",
      description: "Conditions particulières ou remarques (optionnel)",
    },
    delai_realisation: {
      type: "string",
      description: "Durée estimée des travaux (ex: '3 jours', '2 semaines')",
    },
    validite_jours: {
      type: "integer",
      description: "Validité du devis en jours (défaut: 30)",
    },
  },
  required: ["titre", "description_travaux", "lignes"],
};

export function computeTotals(lignes: Omit<LigneDevis, "total_ht">[]): {
  lignesWithTotals: LigneDevis[];
  total_ht: number;
  total_tva: number;
  total_ttc: number;
} {
  const lignesWithTotals = lignes.map((l) => ({
    ...l,
    total_ht: Math.round(l.quantite * l.prix_unitaire_ht * 100) / 100,
  }));

  const total_ht =
    Math.round(lignesWithTotals.reduce((s, l) => s + l.total_ht, 0) * 100) /
    100;

  const total_tva =
    Math.round(
      lignesWithTotals.reduce(
        (s, l) => s + l.total_ht * (l.tva / 100),
        0
      ) * 100
    ) / 100;

  const total_ttc = Math.round((total_ht + total_tva) * 100) / 100;

  return { lignesWithTotals, total_ht, total_tva, total_ttc };
}
