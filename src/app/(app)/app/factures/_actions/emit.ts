"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  buildAcompteContenu,
  buildSoldeContenu,
  buildAvoirContenu,
} from "@/lib/facturation/from-devis";
import { FACTURE_STATUT } from "@/lib/facturation/statuts";
import type { FactureContenu } from "@/lib/facturation/types";
import { STATUT as DEVIS_STATUT } from "@/lib/devis/statuts";
import type { DevisContenu } from "@/types/devis";

const EmitSchema = z.object({
  devisId: z.string().uuid("Identifiant de devis invalide."),
  type: z.enum(["acompte", "solde"]),
  acomptePct: z.number().min(1).max(100).optional(),
});
export type EmitInput = z.infer<typeof EmitSchema>;

export type EmitResult =
  | { success: true; factureId: string; numero: string }
  | { success: false; error: string };

/**
 * Émet une facture à partir d'un devis **accepté**.
 *  - acompte : `acomptePct` % du devis (une ligne par taux de TVA) ;
 *  - solde   : total du devis moins les acomptes déjà facturés (net à payer).
 *
 * Le numéro est attribué atomiquement par la fonction Postgres `next_facture_numero`
 * (séquence continue, sans trou). La facture est émise directement (statut « emise »).
 */
export async function emettreFacture(raw: EmitInput): Promise<EmitResult> {
  const parsed = EmitSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Données invalides." };
  }
  const { devisId, type, acomptePct } = parsed.data;
  if (type === "acompte" && !acomptePct) {
    return { success: false, error: "Pourcentage d'acompte requis." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Non authentifié." };

  // Devis : appartenance (RLS + filtre explicite) et statut « accepté ».
  const { data: devis } = await supabase
    .from("devis")
    .select("id, numero, contenu, statut, client_id")
    .eq("id", devisId)
    .eq("artisan_id", user.id)
    .single();
  if (!devis) return { success: false, error: "Devis introuvable." };
  if (devis.statut !== DEVIS_STATUT.ACCEPTE) {
    return { success: false, error: "Le devis doit être accepté avant d'être facturé." };
  }

  const devisContenu = devis.contenu as unknown as DevisContenu;

  // Acomptes déjà facturés sur ce devis (pour calculer le net à payer d'un solde).
  const { data: existantes } = await supabase
    .from("factures")
    .select("type, total_ttc")
    .eq("devis_id", devisId)
    .eq("artisan_id", user.id)
    .neq("statut", FACTURE_STATUT.ANNULEE);

  let contenu: FactureContenu;
  let acompte_pct: number | null = null;
  let net_a_payer_ttc: number | null = null;

  if (type === "acompte") {
    const r = buildAcompteContenu(devisContenu, acomptePct!);
    contenu = r.contenu;
    acompte_pct = r.acompte_pct;
  } else {
    const acomptesTtc = (existantes ?? [])
      .filter((f) => f.type === "acompte")
      .reduce((s, f) => s + Number(f.total_ttc ?? 0), 0);
    const r = buildSoldeContenu(devisContenu, acomptesTtc);
    contenu = r.contenu;
    net_a_payer_ttc = r.net_a_payer_ttc;
  }
  contenu.reference_devis = devis.numero;

  // Numérotation atomique (RPC security definer, bornée à l'artisan authentifié).
  const annee = new Date().getFullYear();
  const { data: numero, error: numErr } = await supabase.rpc("next_facture_numero", {
    p_artisan: user.id,
    p_annee: annee,
  });
  if (numErr || !numero) {
    return { success: false, error: `Numérotation impossible : ${numErr?.message ?? "erreur inconnue"}` };
  }

  const { data: facture, error: insErr } = await supabase
    .from("factures")
    .insert({
      artisan_id: user.id,
      client_id: devis.client_id,
      devis_id: devisId,
      numero,
      type,
      statut: FACTURE_STATUT.EMISE,
      contenu,
      total_ht: contenu.total_ht,
      total_tva: contenu.total_tva,
      total_ttc: contenu.total_ttc,
      acompte_pct,
      net_a_payer_ttc,
      emise_le: new Date().toISOString(),
    })
    .select("id, numero")
    .single();

  if (insErr || !facture) {
    console.error("[emettreFacture] insert error:", insErr);
    return { success: false, error: "Enregistrement de la facture échoué." };
  }

  revalidatePath("/app/factures");
  revalidatePath(`/app/devis/${devisId}`);
  return { success: true, factureId: facture.id, numero: facture.numero as string };
}

const AvoirSchema = z.object({
  factureId: z.string().uuid("Identifiant de facture invalide."),
  motif: z.string().max(300).optional(),
});
export type AvoirInput = z.infer<typeof AvoirSchema>;

/**
 * Émet un **avoir** annulant une facture émise (correction — jamais de suppression).
 * L'avoir reprend les montants (positifs) de la facture d'origine ; celle-ci passe
 * au statut « annulee ».
 */
export async function creerAvoir(raw: AvoirInput): Promise<EmitResult> {
  const parsed = AvoirSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Données invalides." };
  }
  const { factureId, motif } = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Non authentifié." };

  const { data: facture } = await supabase
    .from("factures")
    .select("id, contenu, statut, client_id, devis_id")
    .eq("id", factureId)
    .eq("artisan_id", user.id)
    .single();
  if (!facture) return { success: false, error: "Facture introuvable." };
  if (facture.statut === FACTURE_STATUT.ANNULEE) {
    return { success: false, error: "Cette facture est déjà annulée." };
  }

  const avoirContenu = buildAvoirContenu(facture.contenu as unknown as FactureContenu, motif);

  const annee = new Date().getFullYear();
  const { data: numero, error: numErr } = await supabase.rpc("next_facture_numero", {
    p_artisan: user.id,
    p_annee: annee,
  });
  if (numErr || !numero) {
    return { success: false, error: `Numérotation impossible : ${numErr?.message ?? "erreur inconnue"}` };
  }

  const { data: avoir, error: insErr } = await supabase
    .from("factures")
    .insert({
      artisan_id: user.id,
      client_id: facture.client_id,
      devis_id: facture.devis_id,
      numero,
      type: "avoir",
      statut: FACTURE_STATUT.EMISE,
      contenu: avoirContenu,
      total_ht: avoirContenu.total_ht,
      total_tva: avoirContenu.total_tva,
      total_ttc: avoirContenu.total_ttc,
      facture_parent_id: facture.id,
      emise_le: new Date().toISOString(),
    })
    .select("id, numero")
    .single();

  if (insErr || !avoir) {
    console.error("[creerAvoir] insert error:", insErr);
    return { success: false, error: "Émission de l'avoir échouée." };
  }

  // La facture d'origine passe « annulee » (le trigger DB autorise le changement de statut).
  await supabase
    .from("factures")
    .update({ statut: FACTURE_STATUT.ANNULEE })
    .eq("id", factureId)
    .eq("artisan_id", user.id);

  revalidatePath("/app/factures");
  return { success: true, factureId: avoir.id, numero: avoir.numero as string };
}
