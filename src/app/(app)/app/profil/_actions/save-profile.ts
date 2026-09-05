"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { messageValidation } from "@/lib/forms/champs";
import { reportLoadError } from "@/lib/list-state";
import { SESSION_EXPIREE } from "@/lib/messages-artisan";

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
  tva_intra: z.string().max(20).optional(),
  mediateur_nom: z.string().optional(),
  mediateur_url: z.string().url().optional().or(z.literal("")),
});

export type ProfileFormData = z.infer<typeof ProfileSchema>;

export async function saveProfile(raw: unknown): Promise<{ error?: string }> {
  const parsed = ProfileSchema.safeParse(raw);
  if (!parsed.success) {
    const premier = parsed.error.issues[0];
    // Plus de « adresse_complete: Required » : le nom technique du champ et les
    // messages anglais de Zod n'ont rien à faire sous les yeux de l'artisan.
    return { error: messageValidation(premier.path, premier.message) };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: SESSION_EXPIREE };

  const data = parsed.data;

  const { data: lignesModifiees, error } = await supabase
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
      tva_intra: data.tva_intra ?? null,
      mediateur_nom: data.mediateur_nom ?? null,
      mediateur_url: data.mediateur_url || null,
    })
    .eq("id", user.id)
    .select("id");

  // `error.message` renvoyait la phrase brute de Postgres à l'artisan.
  if (error) {
    reportLoadError("enregistrement_profil", error);
    return { error: "Tes informations n'ont pas pu être enregistrées. Réessaie dans un moment." };
  }

  // Zéro ligne modifiée n'est pas une erreur pour Postgres : sans ce contrôle,
  // l'artisan lisait « Profil enregistré » alors que rien n'avait changé — et il
  // le découvrait au moment où son PDF reste bloqué faute de SIRET.
  if (!lignesModifiees || lignesModifiees.length === 0) {
    reportLoadError("enregistrement_profil", new Error("aucune ligne modifiée"));
    return { error: "Tes informations n'ont pas pu être enregistrées. Réessaie dans un moment." };
  }

  revalidatePath("/app/profil");
  return {};
}
