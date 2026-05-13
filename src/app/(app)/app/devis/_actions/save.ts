"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DevisContenu } from "@/types/devis";
import { pushDevisToAirtable } from "@/lib/airtable";

export async function saveDevis(
  contenu: DevisContenu,
  clientId?: string
): Promise<{ success: false; error: string } | never> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Non authentifié" };
  }

  // Numérotation : DEV-AAAA-NNN (séquentiel par artisan)
  const year = new Date().getFullYear();
  const { count } = await supabase
    .from("devis")
    .select("*", { count: "exact", head: true })
    .eq("artisan_id", user.id);

  const seq = String((count ?? 0) + 1).padStart(3, "0");
  const numero = `DEV-${year}-${seq}`;

  const { data, error } = await supabase
    .from("devis")
    .insert({
      artisan_id: user.id,
      client_id: clientId ?? null,
      numero,
      statut: "brouillon",
      contenu: contenu as unknown as Record<string, unknown>,
      total_ht: contenu.total_ht,
      total_ttc: contenu.total_ttc,
    })
    .select("id")
    .single();

  if (error || !data) {
    console.error("[saveDevis] error:", error);
    return { success: false, error: "Erreur lors de la sauvegarde" };
  }

  // Sync Airtable en fire-and-forget (n'bloque pas la redirection)
  const { data: profile } = await supabase
    .from("profiles")
    .select("metier, raison_sociale")
    .eq("id", user.id)
    .single();

  pushDevisToAirtable({
    numero,
    contenu,
    artisanNom: profile?.raison_sociale ?? undefined,
    metier: profile?.metier ?? undefined,
  }).catch(() => {});

  redirect(`/app/devis/${data.id}`);
}
