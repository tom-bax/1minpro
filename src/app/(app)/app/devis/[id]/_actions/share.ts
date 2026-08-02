"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  generateShareToken,
  computeShareExpiry,
  buildShareUrl,
  SHARE_DEFAULT_VALIDITE_JOURS,
} from "@/lib/devis/share";
import { getSiteOrigin } from "@/lib/url";
import { reportLoadError } from "@/lib/list-state";
import { sendDevisShareEmail } from "@/lib/email";
import type { DevisContenu } from "@/types/devis";
import { SESSION_EXPIREE } from "@/lib/messages-artisan";

const ShareInputSchema = z.object({
  devisId: z.string().uuid("Identifiant de devis invalide."),
  email: z.string().email("Adresse email du client invalide."),
  message: z.string().max(1000).optional(),
});

export type ShareInput = z.infer<typeof ShareInputSchema>;

export type ShareResult =
  | { success: true; shareUrl: string; emailSent: boolean; emailSkipped: boolean }
  | { success: false; error: string };

/**
 * Partage un devis avec son client :
 *  1. génère (ou réutilise) un `share_token`,
 *  2. fixe l'expiration et passe le statut à « envoyé »,
 *  3. envoie l'email contenant le lien public.
 *
 * Idempotent sur le token : un devis déjà partagé conserve son lien existant
 * pour ne pas invalider une URL déjà transmise.
 */
export async function shareDevis(rawInput: ShareInput): Promise<ShareResult> {
  const parsed = ShareInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Données invalides." };
  }
  const { devisId, email, message } = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { success: false, error: SESSION_EXPIREE };
  }

  // RLS garantit que l'artisan n'accède qu'à ses propres devis.
  // Le profil est lu ICI (et non après l'envoi) : le SIRET conditionne la
  // conformité du document, il doit être vérifié AVANT que quoi que ce soit
  // parte chez le client.
  const [
    { data: devis, error: devisError },
    { data: profile, error: profileError },
  ] = await Promise.all([
    supabase
      .from("devis")
      .select("id, numero, contenu, statut, share_token, share_expires_at, client_id")
      .eq("id", devisId)
      .eq("artisan_id", user.id)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("raison_sociale, siret")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  // Même distinction : « introuvable » est réservé à un devis réellement absent.
  // Sur une panne, l'artisan est en train d'envoyer à son client — il doit savoir
  // que c'est passager, pas que son devis a disparu.
  if (devisError) {
    reportLoadError("envoi_devis", devisError);
    return { success: false, error: "Impossible de lire ce devis pour l'instant. Réessaie dans un moment." };
  }
  if (!devis) {
    return { success: false, error: "Devis introuvable." };
  }

  // Un devis sans SIRET n'identifie pas l'entreprise qui s'engage : il n'est pas
  // conforme, et le PDF que le client télécharge affichait jusqu'ici « — » à la
  // place. On refuse à LA SOURCE plutôt qu'en bloquant le client, qui n'y peut
  // rien. C'est aussi la cohérence attendue : le PDF est déjà bloqué pour la
  // même raison côté artisan — l'envoi ne devait pas, lui, passer outre.
  if (profileError) {
    reportLoadError("envoi_devis_profil", profileError);
    return { success: false, error: "Impossible de vérifier ton profil pour l'instant. Réessaie dans un moment." };
  }
  if (!profile?.siret?.trim()) {
    return {
      success: false,
      error:
        "Ajoute ton SIRET dans « Mon entreprise » avant d'envoyer : sans lui, le devis reçu par ton client serait incomplet.",
    };
  }

  const contenu = devis.contenu as unknown as DevisContenu;
  const validiteJours = contenu.validite_jours ?? SHARE_DEFAULT_VALIDITE_JOURS;

  // Réutilise le token existant si présent (les liens déjà envoyés restent valides)
  const token = devis.share_token ?? generateShareToken();
  const expiresAt = computeShareExpiry(validiteJours).toISOString();

  const { error: updateError } = await supabase
    .from("devis")
    .update({
      share_token: token,
      share_expires_at: expiresAt,
      statut: "envoye",
      envoye_le: new Date().toISOString(),
      // Un (ré)envoi redémarre le cycle de relance. Sans cette remise à zéro,
      // un devis déjà relancé RELANCE_MAX fois restait bloqué : l'artisan le
      // renvoyait à la main, `envoye_le` repartait, mais `relances_count` gardait
      // sa valeur → plus aucune relance automatique ne partait jamais.
      relances_count: 0,
      derniere_relance_le: null,
    })
    .eq("id", devisId)
    .eq("artisan_id", user.id);

  if (updateError) {
    console.error("[shareDevis] update error:", updateError);
    return { success: false, error: "Impossible d'enregistrer le partage." };
  }

  // Nom du client (le profil artisan est déjà lu plus haut, pour le SIRET).
  const clientNom = await (async () => {
    if (!devis.client_id) return "Cher client";
    const { data: c } = await supabase
      .from("clients")
      .select("nom")
      .eq("id", devis.client_id)
      .single();
    return c?.nom ?? "Cher client";
  })();

  const origin = await getSiteOrigin();
  const shareUrl = buildShareUrl(origin, token);

  const emailResult = await sendDevisShareEmail({
    to: email,
    clientNom,
    artisanNom: profile?.raison_sociale ?? "Votre artisan",
    numero: devis.numero,
    totalTtc: contenu.total_ttc,
    shareUrl,
    validiteJours,
    message,
  });

  // Trace l'opération (best-effort, ne bloque jamais le retour)
  await supabase
    .from("agent_runs")
    .insert({
      artisan_id: user.id,
      devis_id: devisId,
      mode: "share_devis",
      status: emailResult.sent ? "success" : "skipped",
      error_message: "error" in emailResult ? emailResult.error : null,
    })
    .then(() => {}, () => {});

  revalidatePath(`/app/devis/${devisId}`);

  if (!emailResult.sent && "error" in emailResult && emailResult.error) {
    // L'email a échoué MAIS le lien de partage est bien enregistré : on ne
    // renvoie pas un échec sec. On remonte le lien avec une consigne claire
    // (le copier et l'envoyer soi-même) plutôt que le message brut du
    // fournisseur d'emails, incompréhensible pour un artisan.
    console.error("[shareDevis] envoi email échoué:", emailResult.error);
    return {
      success: true,
      shareUrl,
      emailSent: false,
      emailSkipped: true,
    };
  }

  return {
    success: true,
    shareUrl,
    emailSent: emailResult.sent,
    emailSkipped: !emailResult.sent && "skipped" in emailResult && emailResult.skipped === true,
  };
}

const RevoquerSchema = z.object({
  devisId: z.string().uuid("Identifiant de devis invalide."),
});

export type RevoquerResult = { success: true } | { success: false; error: string };

/**
 * Coupe l'accès au lien public d'un devis.
 *
 * POURQUOI CETTE ACTION MANQUAIT ET POURQUOI ELLE COMPTE. Le lien de partage
 * était créé une fois et **jamais annulable**. Un devis envoyé à la mauvaise
 * adresse restait consultable 30 jours par son destinataire — avec les prix de
 * l'artisan, ses coordonnées, et le bouton « Accepter » qui engage.
 *
 * Le partage est par ailleurs idempotent sur le token : repartager le même
 * devis à une AUTRE adresse réutilise le lien déjà transmis. Sans révocation,
 * le premier destinataire suivait donc les modifications d'un devis qui ne le
 * concernait plus.
 *
 * On ne touche pas au statut : le devis a bien été envoyé, et le nier
 * réécrirait l'historique. On coupe l'accès, rien d'autre. Un nouveau partage
 * génère alors un nouveau lien, sans rapport avec l'ancien.
 */
export async function revoquerPartage(raw: { devisId: string }): Promise<RevoquerResult> {
  const parsed = RevoquerSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Données invalides." };
  }
  const { devisId } = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: SESSION_EXPIREE };

  // `.select()` : mettre à jour zéro ligne n'est pas une erreur en Postgres.
  // Sans ce contrôle, on annoncerait « lien coupé » à un artisan dont le lien
  // reste actif — exactement le message qu'il ne faut pas se tromper à donner.
  const { data: touched, error } = await supabase
    .from("devis")
    .update({ share_token: null, share_expires_at: null })
    .eq("id", devisId)
    .eq("artisan_id", user.id)
    .select("id");

  if (error) {
    reportLoadError("revocation_partage", error);
    return { success: false, error: "Le lien n'a pas pu être coupé. Réessaie dans un moment." };
  }
  if (!touched || touched.length === 0) {
    return { success: false, error: "Ce devis est introuvable — recharge la page." };
  }

  revalidatePath(`/app/devis/${devisId}`);
  return { success: true };
}
