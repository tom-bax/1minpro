"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const CertificationSchema = z.object({
  type: z.string(),
  numero: z.string().optional(),
  organisme: z.string().optional(),
});

const AssuranceSchema = z.object({
  assureur: z.string().optional(),
  numero_contrat: z.string().optional(),
  validite: z.string().optional(),
});

const ProfileSchema = z.object({
  // Identité
  raison_sociale: z.string().min(1),
  siret: z.string().regex(/^\d{14}$/, "SIRET : 14 chiffres sans espace"),
  adresse_complete: z.string().optional(),
  telephone: z.string().optional(),
  email_pro: z.string().email().optional().or(z.literal("")),
  // Tarification
  taux_horaire: z.coerce.number().positive().optional(),
  marge_materiaux_pct: z.coerce.number().min(0).max(200).optional(),
  tva_default: z.coerce.number().refine((v) => [5.5, 10, 20].includes(v)).optional(),
  acompte_pct: z.coerce.number().min(0).max(100).optional(),
  delai_paiement_jours: z.coerce.number().int().min(0).optional(),
  // Légal
  assurance_decennale: AssuranceSchema.optional(),
  certifications: z.array(CertificationSchema).optional(),
  mediateur_nom: z.string().optional(),
  mediateur_url: z.string().url().optional().or(z.literal("")),
});

export type ProfileFormData = z.infer<typeof ProfileSchema>;

export async function saveProfile(raw: unknown): Promise<{ error?: string }> {
  const parsed = ProfileSchema.safeParse(raw);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return { error: `${firstError.path.join(".")}: ${firstError.message}` };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Non authentifié" };

  const data = parsed.data;

  const { error } = await supabase
    .from("profiles")
    .update({
      raison_sociale: data.raison_sociale,
      siret: data.siret,
      adresse_complete: data.adresse_complete ?? null,
      telephone: data.telephone ?? null,
      email_pro: data.email_pro || null,
      taux_horaire: data.taux_horaire ?? null,
      marge_materiaux_pct: data.marge_materiaux_pct ?? null,
      tva_default: data.tva_default ?? null,
      acompte_pct: data.acompte_pct ?? null,
      delai_paiement_jours: data.delai_paiement_jours ?? null,
      assurance_decennale: data.assurance_decennale ?? null,
      certifications: data.certifications ?? [],
      mediateur_nom: data.mediateur_nom ?? null,
      mediateur_url: data.mediateur_url || null,
    })
    .eq("id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/app/profil");
  return {};
}
