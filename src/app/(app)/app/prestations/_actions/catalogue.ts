"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { UNITES } from "@/types/devis";
import { messageValidation, ECHEC_ENREGISTREMENT } from "@/lib/forms/champs";
import { reportLoadError } from "@/lib/list-state";
import { SESSION_EXPIREE } from "@/lib/messages-artisan";

/**
 * Une écriture qui ne touche AUCUNE ligne n'est pas une erreur pour Postgres.
 * Sans ce contrôle, modifier ou supprimer une prestation qui n'existe plus (ou
 * qui n'appartient pas à l'artisan) répondait « c'est fait » : le message de
 * succès s'affichait, la liste se rechargeait inchangée, et l'artisan croyait
 * l'application cassée. Sur le catalogue, la conséquence va plus loin —
 * désactiver un prix sans que ça prenne effet, c'est continuer à chiffrer avec.
 */
const AUCUNE_LIGNE =
  "Cette prestation n'existe plus. Recharge la page pour voir ton catalogue à jour.";

const PrestationFormSchema = z.object({
  nom: z.string().min(1, "Nom requis"),
  categorie: z.string().optional(),
  description: z.string().optional(),
  unite: z.enum(UNITES),
  temps_minutes_par_unite: z.coerce.number().positive().optional().or(z.literal("")),
  prix_mo_unitaire_ht: z.coerce.number().nonnegative().optional().or(z.literal("")),
});

type ActionResult = { success: true } | { success: false; error: string };

async function getAuthUser() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { supabase, user: null };
  return { supabase, user };
}

export async function createPrestation(formData: FormData): Promise<ActionResult> {
  const { supabase, user } = await getAuthUser();
  if (!user) return { success: false, error: SESSION_EXPIREE };

  const parsed = PrestationFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const premier = parsed.error.issues[0];
    return { success: false, error: messageValidation(premier.path, premier.message) };
  }

  const d = parsed.data;
  const { error } = await supabase.from("prestations_catalogue").insert({
    artisan_id: user.id,
    nom: d.nom,
    categorie: d.categorie || null,
    description: d.description || null,
    unite: d.unite,
    temps_minutes_par_unite: d.temps_minutes_par_unite || null,
    prix_mo_unitaire_ht: d.prix_mo_unitaire_ht || null,
    materiaux_associes: [],
  });

  if (error) {
    reportLoadError("prestation_creation", error);
    return { success: false, error: ECHEC_ENREGISTREMENT };
  }
  revalidatePath("/app/prestations");
  return { success: true };
}

export async function updatePrestation(id: string, formData: FormData): Promise<ActionResult> {
  const { supabase, user } = await getAuthUser();
  if (!user) return { success: false, error: SESSION_EXPIREE };

  const parsed = PrestationFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const premier = parsed.error.issues[0];
    return { success: false, error: messageValidation(premier.path, premier.message) };
  }

  const d = parsed.data;
  const { data: touchees, error } = await supabase
    .from("prestations_catalogue")
    .update({
      nom: d.nom,
      categorie: d.categorie || null,
      description: d.description || null,
      unite: d.unite,
      temps_minutes_par_unite: d.temps_minutes_par_unite || null,
      prix_mo_unitaire_ht: d.prix_mo_unitaire_ht || null,
    })
    .eq("id", id)
    .eq("artisan_id", user.id)
    .select("id");

  if (error) {
    reportLoadError("prestation_modification", error);
    return { success: false, error: ECHEC_ENREGISTREMENT };
  }
  if (!touchees || touchees.length === 0) return { success: false, error: AUCUNE_LIGNE };

  revalidatePath("/app/prestations");
  return { success: true };
}

export async function togglePrestationActif(id: string, actif: boolean): Promise<ActionResult> {
  const { supabase, user } = await getAuthUser();
  if (!user) return { success: false, error: SESSION_EXPIREE };

  const { data: touchees, error } = await supabase
    .from("prestations_catalogue")
    .update({ actif })
    .eq("id", id)
    .eq("artisan_id", user.id)
    .select("id");

  if (error) {
    reportLoadError("prestation_activation", error);
    return { success: false, error: ECHEC_ENREGISTREMENT };
  }
  // Le cas le plus coûteux : croire avoir désactivé un prix alors qu'il reste
  // actif, donc continuer à chiffrer les devis avec.
  if (!touchees || touchees.length === 0) return { success: false, error: AUCUNE_LIGNE };

  revalidatePath("/app/prestations");
  return { success: true };
}

export async function deletePrestation(id: string): Promise<ActionResult> {
  const { supabase, user } = await getAuthUser();
  if (!user) return { success: false, error: SESSION_EXPIREE };

  const { data: touchees, error } = await supabase
    .from("prestations_catalogue")
    .delete()
    .eq("id", id)
    .eq("artisan_id", user.id)
    .select("id");

  if (error) {
    reportLoadError("prestation_suppression", error);
    return { success: false, error: ECHEC_ENREGISTREMENT };
  }
  if (!touchees || touchees.length === 0) return { success: false, error: AUCUNE_LIGNE };

  revalidatePath("/app/prestations");
  return { success: true };
}
