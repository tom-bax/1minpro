"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DevisContenu } from "@/types/devis";
import {
  buildPrixObservations,
  logPrixObservations,
} from "@/lib/devis/prix-observations";
import {
  formatDevisNumero,
  nextDevisSequence,
  interpretRpcNumero,
} from "@/lib/devis/numerotation";
import { reportLoadError } from "@/lib/list-state";
import { SESSION_EXPIREE } from "@/lib/messages-artisan";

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
    return { success: false, error: SESSION_EXPIREE };
  }

  // Numérotation : DEV-AAAA-NNN (séquentiel par artisan).
  //
  // Chemin nominal — la fonction Postgres `next_devis_numero` (migration 007)
  // attribue la séquence ATOMIQUEMENT, comme `next_facture_numero` le fait pour
  // les factures depuis la 005. Deux enregistrements simultanés ne peuvent plus
  // obtenir le même numéro, et un index unique le garantit en dernier ressort.
  const year = new Date().getFullYear();
  const rpc = await supabase.rpc("next_devis_numero", {
    p_artisan: user.id,
    p_annee: year,
  });
  const issue = interpretRpcNumero(rpc.data, rpc.error);

  if (issue.kind === "refus") {
    reportLoadError("numerotation_devis", rpc.error ?? new Error("numéro vide"));
    return {
      success: false,
      error:
        "Impossible d'enregistrer ce devis pour l'instant. Réessaie dans un moment — rien n'est perdu.",
    };
  }

  let numero: string;

  if (issue.kind === "numero") {
    numero = issue.numero;
  } else {
    // Repli — la migration 007 n'est pas encore appliquée. Le produit ne doit
    // pas s'arrêter de fonctionner parce qu'une migration attend : on retombe
    // sur le comptage applicatif, correct hors simultanéité stricte.
    //
    // Ce compteur doit être LU pour être fiable. S'il échoue, `count` vaut null :
    // la version d'origine repartait de 0 et produisait `DEV-AAAA-001` — le
    // numéro du tout premier devis, en double, sur un document destiné au
    // client. Un compteur qu'on n'a pas pu lire ne numérote pas.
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
    numero = formatDevisNumero(year, sequence);
  }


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
