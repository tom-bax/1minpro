"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { evaluateClientResponse } from "@/lib/devis/respond-guard";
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

  const admin = createAdminClient();

  const { data: devis, error } = await admin
    .from("devis")
    .select("id, numero, statut, contenu, share_expires_at, artisan_id")
    .eq("share_token", token)
    .single();

  if (error || !devis) {
    return { success: false, error: "Devis introuvable ou lien invalide.", code: "not_found" };
  }

  // Garde-fou pur (validation signature / expiration / immuabilité) — testé.
  const decision = evaluateClientResponse({
    action,
    signature,
    statut: devis.statut,
    shareExpiresAt: devis.share_expires_at,
  });
  if (!decision.ok) {
    return { success: false, error: decision.error, code: decision.code };
  }

  const now = new Date().toISOString();
  const update =
    decision.statut === "accepte"
      ? { statut: "accepte", accepte_le: now, refuse_le: null, signature_client: decision.signature }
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
        clientNom: decision.signature ?? "Le client",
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
