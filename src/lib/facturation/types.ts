import { z } from "zod";
import { LigneDevisSchema } from "@/types/devis";

/**
 * Types et schémas de la facturation. Une facture réutilise la forme des lignes
 * du devis (`LigneDevisSchema`) : mêmes unités, mêmes taux de TVA légaux.
 */

export const FACTURE_TYPES = ["acompte", "situation", "solde", "avoir"] as const;
export type FactureType = (typeof FACTURE_TYPES)[number];

export const FACTURE_STATUTS = ["brouillon", "emise", "payee", "annulee"] as const;
export type FactureStatut = (typeof FACTURE_STATUTS)[number];

/** Contenu figé d'une facture (snapshot à l'émission). */
export const FactureContenuSchema = z.object({
  lignes: z.array(LigneDevisSchema).min(1),
  total_ht: z.number(),
  total_tva: z.number(),
  total_ttc: z.number(),
  /** Référence au devis d'origine (numéro), pour la traçabilité. */
  reference_devis: z.string().optional(),
  /** Total déjà réglé en acompte (factures d'acompte émises) — pour un solde. */
  acomptes_deduits_ttc: z.number().optional(),
  /** Note libre (ex : « Facture d'acompte 30 % »). */
  note: z.string().optional(),
});

export type FactureContenu = z.infer<typeof FactureContenuSchema>;
