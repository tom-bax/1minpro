"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { evaluateClientResponse } from "@/lib/devis/respond-guard";
import { STATUT } from "@/lib/devis/statuts";
import { reportLoadError } from "@/lib/list-state";
import { getSiteOrigin } from "@/lib/url";
import { sendDevisDecisionEmail } from "@/lib/email";
import { decrireNotification, type ResultatEnvoi } from "@/lib/devis/notification-artisan";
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

  // `maybeSingle()` : `single()` renvoie une erreur quand il n'y a aucune ligne,
  // ce qui rendait « lien inconnu » et « base injoignable » indiscernables.
  const { data: devis, error } = await admin
    .from("devis")
    .select("id, numero, statut, contenu, share_expires_at, artisan_id")
    .eq("share_token", token)
    .maybeSingle();

  // Le client est en train d'ACCEPTER. Lui dire que son lien est invalide parce
  // qu'une requête a échoué, c'est le faire renoncer au moment de la signature —
  // et l'artisan perd l'affaire sans jamais savoir pourquoi.
  if (error) {
    reportLoadError("reponse_client_devis", error);
    return {
      success: false,
      error: "Nous n'arrivons pas à enregistrer votre réponse à l'instant. Le lien reste valable — réessayez dans quelques minutes.",
    };
  }

  if (!devis) {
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

  // Écriture CONDITIONNELLE au statut, comme le cron de relances : entre la
  // lecture ci-dessus et cette mise à jour, une autre réponse a pu passer
  // (double-clic, deux onglets, lien ouvert deux fois). Sans cette condition, la
  // seconde écrasait la première — un devis refusé pouvait redevenir accepté.
  // `select()` nous dit combien de lignes ont réellement changé.
  const { data: updated, error: updateError } = await admin
    .from("devis")
    .update(update)
    .eq("id", devis.id)
    .eq("statut", STATUT.ENVOYE)
    .select("id");

  if (updateError) {
    reportLoadError("reponse_client_update", updateError);
    return { success: false, error: "Une erreur est survenue. Réessayez dans un instant." };
  }

  // Aucune ligne touchée : le devis n'était plus « envoyé » au moment d'écrire.
  // La décision déjà enregistrée fait foi — on ne la remplace pas en silence.
  if (!updated || updated.length === 0) {
    return {
      success: false,
      error: "Ce devis a déjà reçu une réponse. Rechargez la page pour voir où il en est.",
      code: "already",
    };
  }

  // ── Notifie l'artisan ───────────────────────────────────────────────────
  //
  // Reste « au mieux » : la décision du client EST enregistrée, et il ne doit
  // pas voir d'erreur parce que l'e-mail de l'artisan n'est pas parti.
  //
  // Mais le résultat de l'envoi était JETÉ. `sendDevisDecisionEmail` renvoie
  // `{ sent: false, error }` sans lever : le `catch` ne se déclenchait jamais
  // pour une erreur du fournisseur, et l'échec ne laissait aucune trace, nulle
  // part. Un artisan jamais prévenu que son client vient d'accepter était donc
  // indiagnostiquable — or c'est ce message qui déclenche la facturation.
  let profilLu = false;
  let destinataire: string | null = null;
  let envoi: ResultatEnvoi | null = null;
  try {
    // `maybeSingle()` : `single()` lève quand il n'y a AUCUNE ligne, ce qui
    // faisait passer un profil absent pour une panne. On sépare les deux.
    const { data: profile, error: profilErr } = await admin
      .from("profiles")
      .select("email_pro, raison_sociale")
      .eq("id", devis.artisan_id)
      .maybeSingle();

    profilLu = !profilErr;
    destinataire = profile?.email_pro ?? null;

    const contenu = devis.contenu as unknown as DevisContenu;
    if (destinataire) {
      const origin = await getSiteOrigin();
      envoi = await sendDevisDecisionEmail({
        to: destinataire,
        artisanNom: profile?.raison_sociale ?? "Artisan",
        clientNom: decision.signature ?? "Le client",
        numero: devis.numero,
        totalTtc: contenu.total_ttc,
        accepte: action === "accept",
        dashboardUrl: `${origin}/app/devis/${devis.id}`,
      });
    }
  } catch (err) {
    // Il reste des façons de lever : origine du site illisible, panne réseau.
    profilLu = true;
    envoi = { sent: false, error: err instanceof Error ? err.message : String(err) };
  }

  const notification = decrireNotification({ profilLu, destinataire, envoi });
  if (notification.trace) console.warn(`[respondToDevis] ${notification.trace}`);

  // ── Trace ───────────────────────────────────────────────────────────────
  //
  // `status` décrit la DÉCISION DU CLIENT, qui a bien abouti — la marquer
  // « skipped » parce qu'un e-mail n'est pas parti ferait croire que le client
  // n'a pas répondu, ce qui est bien pire que le défaut qu'on corrige.
  // Le sort de la notification va donc dans `error_message`, et `null` quand
  // elle est partie : une trace posée sur un succès rend les vraies illisibles.
  await admin
    .from("agent_runs")
    .insert({
      artisan_id: devis.artisan_id,
      devis_id: devis.id,
      mode: action === "accept" ? "client_accept" : "client_refuse",
      status: "success",
      error_message: notification.trace,
    })
    .then(() => {}, () => {});

  revalidatePath(`/devis/${token}`);

  return { success: true, statut: action === "accept" ? "accepte" : "refuse" };
}
