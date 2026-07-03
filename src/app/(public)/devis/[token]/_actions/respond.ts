"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { isShareValid } from "@/lib/devis/share";
import { getSiteOrigin } from "@/lib/url";
import { sendDevisDecisionEmail } from "@/lib/email";
import type { DevisContenu } from "@/types/devis";

const RespondSchema = z.object({
  token: z.string().min(10),
  action: z.enum(["accept", "refuse"]),
  signature: z.string().trim().max(120).optional(),
});

export type RespondInput = z.infer<typeof RespondSchema>;

export type RespondResult =
  | { success: true; statut: "accepte" | "refuse" }
  | { success: false; error: string; code?: "not_found" | "expired" | "already" | "validation" };

/**
 * Réponse publique d'un client à un devis partagé (acceptation ou refus).
 *
 * Sécurité : aucune session utilisateur ici. On utilise le client service_role
 * mais l'accès est strictement borné par :
 *   - correspondance exacte du `share_token`,
 *   - validité (non expiré),
 *   - statut courant « envoye » (empêche double réponse / modification post-décision).
 */
export async function respondToDevis(rawInput: RespondInput): Promise<RespondResult> {
  const parsed = RespondSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: "Requête invalide.", code: "validation" };
  }
  const { token, action, signature } = parsed.data;

  if (action === "accept" && (!signature || signature.length < 2)) {
    return {
      success: false,
      error: "Merci d'indiquer votre nom complet pour valider la signature « Bon pour accord ».",
      code: "validation",
    };
  }

  const admin = createAdminClient();

  const { data: devis, error } = await admin
    .from("devis")
    .select("id, numero, statut, contenu, share_expires_at, artisan_id")
    .eq("share_token", token)
    .single();

  if (error || !devis) {
    return { success: false, error: "Devis introuvable ou lien invalide.", code: "not_found" };
  }

  if (!isShareValid(devis.share_expires_at)) {
    return { success: false, error: "Ce lien a expiré. Contactez votre artisan pour en recevoir un nouveau.", code: "expired" };
  }

  if (devis.statut === "accepte" || devis.statut === "refuse") {
    return {
      success: false,
      error: devis.statut === "accepte" ? "Ce devis a déjà été accepté." : "Ce devis a déjà été refusé.",
      code: "already",
    };
  }

  const now = new Date().toISOString();
  const update =
    action === "accept"
      ? { statut: "accepte", accepte_le: now, refuse_le: null, signature_client: signature!.trim() }
      : { statut: "refuse", refuse_le: now };

  const { error: updateError } = await admin.from("devis").update(update).eq("id", devis.id);
  if (updateError) {
    console.error("[respondToDevis] update error:", updateError);
    return { success: false, error: "Une erreur est survenue. Réessayez dans un instant." };
  }

  // Notifie l'artisan (best-effort)
  try {
    const { data: profile } = await admin
      .from("profiles")
      .select("email_pro, raison_sociale")
      .eq("id", devis.artisan_id)
      .single();

    const contenu = devis.contenu as unknown as DevisContenu;
    if (profile?.email_pro) {
      const origin = await getSiteOrigin();
      await sendDevisDecisionEmail({
        to: profile.email_pro,
        artisanNom: profile.raison_sociale ?? "Artisan",
        clientNom: action === "accept" ? signature!.trim() : "Le client",
        numero: devis.numero,
        totalTtc: contenu.total_ttc,
        accepte: action === "accept",
        dashboardUrl: `${origin}/app/devis/${devis.id}`,
      });
    }
  } catch (err) {
    console.warn("[respondToDevis] notification artisan échouée:", err);
  }

  // Log
  await admin
    .from("agent_runs")
    .insert({
      artisan_id: devis.artisan_id,
      devis_id: devis.id,
      mode: action === "accept" ? "client_accept" : "client_refuse",
      status: "success",
    })
    .then(() => {}, () => {});

  revalidatePath(`/devis/${token}`);

  return { success: true, statut: action === "accept" ? "accepte" : "refuse" };
}
