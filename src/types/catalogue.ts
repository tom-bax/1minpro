import { z } from "zod";
import { UNITES } from "./devis";

// ── Matériau associé à une prestation ────────────────────────────────────────
export const MateriauAssocieSchema = z.object({
  nom: z.string().min(1),
  quantite_par_unite: z.number().positive(),
});
export type MateriauAssocie = z.infer<typeof MateriauAssocieSchema>;

// ── Prestation du catalogue artisan ──────────────────────────────────────────
export const PrestationCatalogueSchema = z.object({
  id: z.string().uuid(),
  artisan_id: z.string().uuid(),
  nom: z.string().min(1),
  categorie: z.string().nullable(),
  description: z.string().nullable(),
  unite: z.enum(UNITES),
  temps_minutes_par_unite: z.number().positive().nullable(),
  prix_mo_unitaire_ht: z.number().nonnegative().nullable(),
  materiaux_associes: z.array(MateriauAssocieSchema).default([]),
  actif: z.boolean().default(true),
  created_at: z.string(),
  updated_at: z.string(),
});
export type PrestationCatalogue = z.infer<typeof PrestationCatalogueSchema>;

// Schema pour la création (sans id/timestamps)
export const CreatePrestationSchema = PrestationCatalogueSchema.omit({
  id: true,
  artisan_id: true,
  created_at: true,
  updated_at: true,
});
export type CreatePrestation = z.infer<typeof CreatePrestationSchema>;

// ── Matériau / fourniture ────────────────────────────────────────────────────
export const MateriauSchema = z.object({
  id: z.string().uuid(),
  artisan_id: z.string().uuid(),
  nom: z.string().min(1),
  categorie: z.string().nullable(),
  fournisseur: z.string().nullable(),
  reference: z.string().nullable(),
  prix_achat_ht: z.number().nonnegative().nullable(),
  unite: z.enum(UNITES),
  conditionnement: z.string().nullable(),
  actif: z.boolean().default(true),
  created_at: z.string(),
});
export type Materiau = z.infer<typeof MateriauSchema>;

// ── Version de devis (historique modifications) ───────────────────────────────
export const DevisVersionSchema = z.object({
  id: z.string().uuid(),
  devis_id: z.string().uuid(),
  version_num: z.number().int().positive(),
  snapshot: z.record(z.string(), z.unknown()),
  modified_by: z.enum(["user", "ai"]),
  modification_summary: z.string().nullable(),
  created_at: z.string(),
});
export type DevisVersion = z.infer<typeof DevisVersionSchema>;

// ── Profil artisan enrichi (champs Phase 1) ───────────────────────────────────
export const CertificationSchema = z.object({
  nom: z.string(),
  organisme: z.string(),
  numero: z.string().optional(),
});
export type Certification = z.infer<typeof CertificationSchema>;

export const AssuranceDecennaleSchema = z.object({
  assureur: z.string().optional(),
  numero_contrat: z.string().optional(),
  zone_couverture: z.string().optional(),
});
export type AssuranceDecennale = z.infer<typeof AssuranceDecennaleSchema>;

export const ZoneInterventionSchema = z.object({
  departements: z.array(z.string()).default([]),
  codes_postaux: z.array(z.string()).default([]),
});
export type ZoneIntervention = z.infer<typeof ZoneInterventionSchema>;

export const ArtisanProfileExtendedSchema = z.object({
  taux_horaire: z.number().positive().nullable(),
  marge_materiaux_pct: z.number().nonnegative().default(20),
  adresse_complete: z.string().nullable(),
  code_postal: z.string().nullable(),
  zone_intervention: ZoneInterventionSchema.default({ departements: [], codes_postaux: [] }),
  certifications: z.array(CertificationSchema).default([]),
  assurance_decennale: AssuranceDecennaleSchema.default({}),
  mediateur_nom: z.string().nullable(),
  mediateur_url: z.string().url().nullable(),
  acompte_pct: z.number().nonnegative().default(30),
  delai_paiement_jours: z.number().int().positive().default(30),
});
export type ArtisanProfileExtended = z.infer<typeof ArtisanProfileExtendedSchema>;

// ── Helper : calcul prix MO d'une prestation ─────────────────────────────────
// Prix MO = taux_horaire × (temps_minutes / 60)
export function computePrixMo(
  tauxHoraire: number,
  tempsMinutesParUnite: number
): number {
  return Math.round((tauxHoraire * (tempsMinutesParUnite / 60)) * 100) / 100;
}

// Prix vente matériau = prix achat × (1 + marge/100)
export function computePrixVenteMateriau(
  prixAchat: number,
  margePct: number
): number {
  return Math.round(prixAchat * (1 + margePct / 100) * 100) / 100;
}
