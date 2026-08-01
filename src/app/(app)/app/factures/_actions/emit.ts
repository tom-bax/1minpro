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
import { assessFactureEmission } from "@/lib/facturation/emission-guard";
import type { FactureContenu } from "@/lib/facturation/types";
import type { DevisContenu } from "@/types/devis";
import { reportLoadError } from "@/lib/list-state";
import { SESSION_EXPIREE } from "@/lib/messages-artisan";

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

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: SESSION_EXPIREE };

  // Devis : appartenance (RLS + filtre explicite) et statut « accepté ».
  const { data: devis, error: devisError } = await supabase
    .from("devis")
    .select("id, numero, contenu, statut, client_id")
    .eq("id", devisId)
    .eq("artisan_id", user.id)
    .maybeSingle();
  // « Introuvable » sur une lecture en échec est faux ET inquiétant : on facture
  // ici, l'artisan croirait son devis accepté disparu au moment d'encaisser.
  if (devisError) {
    reportLoadError("facturation_devis", devisError);
    return { success: false, error: "Impossible de lire ce devis pour l'instant. Réessaie dans un moment." };
  }
  if (!devis) return { success: false, error: "Devis introuvable." };

  const devisContenu = devis.contenu as unknown as DevisContenu;

  // Factures déjà émises sur ce devis : servent au garde-fou comptable (cumul
  // d'acomptes, unicité du solde) ET au calcul du net à payer d'un solde.
  const { data: existantes, error: existantesError } = await supabase
    .from("factures")
    .select("type, statut, total_ttc, acompte_pct, created_at")
    .eq("devis_id", devisId)
    .eq("artisan_id", user.id);

  // `existantes ?? []` transformait une lecture EN ÉCHEC en « aucune facture
  // émise sur ce devis ». Deux conséquences, toutes deux sur un document que
  // l'artisan envoie à son client :
  //   • le garde-fou comptable est désarmé — un DEUXIÈME acompte ou un deuxième
  //     solde passe, et le client est facturé deux fois ;
  //   • sur un solde, les acomptes déjà encaissés ne sont plus déduits : la
  //     facture réclame au client ce qu'il a déjà payé.
  // La lecture du devis, dix lignes plus haut, était déjà protégée. Pas celle-ci.
  if (existantesError) {
    reportLoadError("facturation_existantes", existantesError);
    return {
      success: false,
      error:
        "Impossible de vérifier ce qui a déjà été facturé sur ce devis. On ne va pas risquer de facturer deux fois — réessaie dans un moment.",
    };
  }

  // Garde-fou pur (testé) : devis accepté, cumul d'acomptes ≤ 100 %, un seul solde.
  const decision = assessFactureEmission({
    type,
    devisStatut: devis.statut,
    acomptePct,
    facturesExistantes: existantes ?? [],
  });
  if (!decision.ok) {
    return { success: false, error: decision.error };
  }

  let contenu: FactureContenu;
  let acompte_pct: number | null = null;
  let net_a_payer_ttc: number | null = null;

  if (decision.type === "acompte") {
    const r = buildAcompteContenu(devisContenu, decision.acomptePct);
    contenu = r.contenu;
    acompte_pct = r.acompte_pct;
  } else {
    // Acomptes actifs uniquement : une facture annulée par avoir ne se déduit pas.
    const acomptesTtc = (existantes ?? [])
      .filter((f) => f.type === "acompte" && f.statut !== FACTURE_STATUT.ANNULEE)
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
    // Détail technique en logs ; l'artisan reçoit un message actionnable.
    console.error("[facturation] next_facture_numero a échoué:", numErr?.message);
    return {
      success: false,
      error: "Impossible d'attribuer un numéro de facture. Réessaie dans un instant.",
    };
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
  if (!user) return { success: false, error: SESSION_EXPIREE };

  const { data: facture, error: factureError } = await supabase
    .from("factures")
    .select("id, contenu, statut, client_id, devis_id")
    .eq("id", factureId)
    .eq("artisan_id", user.id)
    .maybeSingle();
  // Une facture qu'on n'a pas pu lire n'est pas une facture absente — et sur un
  // registre comptable, la nuance n'est pas rhétorique.
  if (factureError) {
    reportLoadError("facturation_facture", factureError);
    return { success: false, error: "Impossible de lire cette facture pour l'instant. Réessaie dans un moment." };
  }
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
    // Détail technique en logs ; l'artisan reçoit un message actionnable.
    console.error("[facturation] next_facture_numero a échoué:", numErr?.message);
    return {
      success: false,
      error: "Impossible d'attribuer un numéro de facture. Réessaie dans un instant.",
    };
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
  //
  // Cette écriture n'était ni vérifiée ni comptée. Or en Postgres, mettre à jour
  // ZÉRO ligne n'est pas une erreur : l'avoir partait, la facture d'origine
  // restait « émise », et l'artisan lisait « avoir créé » devant un registre où
  // la facture annulée figure toujours comme due. Sur un document comptable, ce
  // silence-là se paie au moment de la relance ou du contrôle.
  const { data: annulees, error: annulErr } = await supabase
    .from("factures")
    .update({ statut: FACTURE_STATUT.ANNULEE })
    .eq("id", factureId)
    .eq("artisan_id", user.id)
    .select("id");

  if (annulErr || (annulees?.length ?? 0) === 0) {
    reportLoadError("facturation_annulation", annulErr ?? new Error("aucune ligne annulée"));
    revalidatePath("/app/factures");
    // L'avoir EXISTE : le taire produirait un registre incompréhensible. On dit
    // exactement où en est le dossier, et quel geste reste à faire.
    return {
      success: false,
      error: `L'avoir ${String(avoir.numero)} a bien été créé, mais la facture d'origine n'a pas pu être marquée annulée. Rouvre-la dans un moment pour terminer l'annulation.`,
    };
  }

  revalidatePath("/app/factures");
  return { success: true, factureId: avoir.id, numero: avoir.numero as string };
}
