"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DevisContenu } from "@/types/devis";
import {
  buildPrixObservations,
  logPrixObservations,
} from "@/lib/devis/prix-observations";
import { formatDevisNumero, nextDevisSequence } from "@/lib/devis/numerotation";
import { reportLoadError } from "@/lib/list-state";

/** Métadonnées d'origine du devis, pour le calibrage « TES prix ». */
export type SaveDevisMeta = {
  /** Devis tel que proposé par l'IA, avant édition par l'artisan (si génération). */
  propositionIA?: DevisContenu | null;
};

export async function saveDevis(
  contenu: DevisContenu,
  clientId?: string,
  meta?: SaveDevisMeta
): Promise<{ success: false; error: string } | never> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Non authentifié" };
  }

  // Numérotation : DEV-AAAA-NNN (séquentiel par artisan).
  //
  // Le compteur doit être LU pour être fiable. Si la requête échoue, `count`
  // vaut null : la version précédente repartait alors de 0 et produisait
  // `DEV-AAAA-001` — le numéro du tout premier devis de l'artisan, en double,
  // sur un document destiné à son client. Et rien ne le rattrapait ensuite :
  // contrairement aux factures, `devis.numero` n'a pas d'index unique en base.
  //
  // Un compteur qu'on n'a pas pu lire ne permet pas de numéroter. On s'arrête
  // là plutôt que d'écrire un numéro faux : le devis n'est pas perdu, il est
  // encore à l'écran, et l'artisan peut réessayer.
  const year = new Date().getFullYear();
  const { count, error: countError } = await supabase
    .from("devis")
    .select("*", { count: "exact", head: true })
    .eq("artisan_id", user.id);

  const sequence = nextDevisSequence(count, countError);
  if (sequence === null) {
    reportLoadError("numerotation_devis", countError ?? new Error("count indisponible"));
    return {
      success: false,
      error:
        "Impossible d'enregistrer ce devis pour l'instant. Réessaie dans un moment — rien n'est perdu.",
    };
  }

  const numero = formatDevisNumero(year, sequence);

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

  // ── Carburant du flywheel « TES prix » ──────────────────────────────────────
  // On enregistre les prix validés par l'artisan, diffés contre la proposition IA.
  // Awaité AVANT le redirect (le code post-redirect ne s'exécute pas), mais
  // skip-gracieux : n'interrompt jamais la sauvegarde si la migration 006 manque.
  const observations = buildPrixObservations(
    contenu,
    meta?.propositionIA ?? null,
    "generation"
  );
  await logPrixObservations(supabase, user.id, data.id, observations);

  redirect(`/app/devis/${data.id}`);
}
