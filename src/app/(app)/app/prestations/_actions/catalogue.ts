"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { UNITES } from "@/types/devis";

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
  if (!user) return { success: false, error: "Non authentifié" };

  const parsed = PrestationFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };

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

  if (error) return { success: false, error: error.message };
  revalidatePath("/app/prestations");
  return { success: true };
}

export async function updatePrestation(id: string, formData: FormData): Promise<ActionResult> {
  const { supabase, user } = await getAuthUser();
  if (!user) return { success: false, error: "Non authentifié" };

  const parsed = PrestationFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };

  const d = parsed.data;
  const { error } = await supabase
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
    .eq("artisan_id", user.id);

  if (error) return { success: false, error: error.message };
  revalidatePath("/app/prestations");
  return { success: true };
}

export async function togglePrestationActif(id: string, actif: boolean): Promise<ActionResult> {
  const { supabase, user } = await getAuthUser();
  if (!user) return { success: false, error: "Non authentifié" };

  const { error } = await supabase
    .from("prestations_catalogue")
    .update({ actif })
    .eq("id", id)
    .eq("artisan_id", user.id);

  if (error) return { success: false, error: error.message };
  revalidatePath("/app/prestations");
  return { success: true };
}

export async function deletePrestation(id: string): Promise<ActionResult> {
  const { supabase, user } = await getAuthUser();
  if (!user) return { success: false, error: "Non authentifié" };

  const { error } = await supabase
    .from("prestations_catalogue")
    .delete()
    .eq("id", id)
    .eq("artisan_id", user.id);

  if (error) return { success: false, error: error.message };
  revalidatePath("/app/prestations");
  return { success: true };
}
