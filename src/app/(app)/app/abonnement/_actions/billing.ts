"use server";

import { createClient } from "@/lib/supabase/server";
import * as Sentry from "@sentry/nextjs";
import { getStripe, getProPriceId } from "@/lib/billing/stripe";
import { verifierOffreStripe, resumerDivergences } from "@/lib/billing/offre-stripe";
import { getSiteOrigin } from "@/lib/url";
import { reportLoadError } from "@/lib/list-state";
import { PAIEMENT_INDISPONIBLE, SESSION_EXPIREE } from "@/lib/messages-artisan";

export type BillingResult = { success: true; url: string } | { success: false; error: string };

/**
 * Crée une session Stripe Checkout (abonnement Pro) et renvoie l'URL de paiement.
 * Crée le client Stripe si nécessaire et le mémorise sur le profil.
 */
export async function createCheckoutSession(): Promise<BillingResult> {
  const stripe = getStripe();
  const priceId = getProPriceId();
  if (!stripe || !priceId) {
    return { success: false, error: PAIEMENT_INDISPONIBLE };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: SESSION_EXPIREE };

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("stripe_customer_id, email_pro, raison_sociale, abonnement_status")
    .eq("id", user.id)
    .maybeSingle();

  // Un profil qu'on n'a pas pu lire fait disparaître le garde-fou juste en
  // dessous : `profile?.abonnement_status` vaut alors undefined, et un artisan
  // DÉJÀ abonné pouvait ouvrir un second paiement. On ne prend pas ce risque
  // sur un chemin qui débite.
  if (profileError || !profile) {
    reportLoadError("checkout_profil", profileError ?? new Error("profil introuvable"));
    return {
      success: false,
      error: "Impossible de vérifier ton abonnement pour l'instant. Réessaie dans un moment — rien n'a été débité.",
    };
  }

  if (profile.abonnement_status === "active") {
    return { success: false, error: "Tu es déjà abonné au plan Pro." };
  }

  const origin = await getSiteOrigin();

  try {
    // ── Ce qui est AFFICHÉ doit être ce qui est DÉBITÉ ──────────────────────
    //
    // `plan.ts` annonce le prix ; le tarif de la plateforme de paiement décide
    // du prélèvement. Rien ne reliait les deux : une phrase de commentaire face
    // à un réglage fait ailleurs, plus tard, dans une interface web.
    //
    // L'écart le plus probable est le plus coûteux — un tarif « taxes
    // incluses » face à un affichage hors taxes fait perdre ~17 % de recette
    // sur CHAQUE abonnement, sans erreur, sans alerte, sans log.
    //
    // On lit donc le tarif réel et on le confronte AVANT d'ouvrir un paiement.
    // Refuser coûte une vente ; débiter le mauvais montant coûte la confiance
    // de l'artisan et se répare mal.
    const tarif = await stripe.prices.retrieve(priceId);
    const verdict = verifierOffreStripe({
      unit_amount: tarif.unit_amount,
      currency: tarif.currency,
      tax_behavior: tarif.tax_behavior ?? null,
      recurring: tarif.recurring
        ? { interval: tarif.recurring.interval, interval_count: tarif.recurring.interval_count }
        : null,
      active: tarif.active,
    });
    if (!verdict.coherent) {
      const detail = resumerDivergences(verdict.divergences);
      // Le détail part dans les journaux : l'artisan n'a aucune action possible
      // dessus, et le nommer à l'écran ne ferait que l'inquiéter.
      console.error("[createCheckoutSession] offre incoherente:", detail);
      Sentry.captureException(
        new Error("Offre incoherente avec le prix affiche - " + detail),
        { tags: { feature: "checkout", kind: "offre" }, level: "error" }
      );
      return { success: false, error: PAIEMENT_INDISPONIBLE };
    }

    // Réutilise ou crée le client Stripe. La création était HORS du try : une
    // panne Stripe ici faisait remonter une erreur brute au lieu d'un message.
    let customerId = profile.stripe_customer_id ?? null;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: profile.email_pro ?? user.email ?? undefined,
        name: profile.raison_sociale ?? undefined,
        metadata: { user_id: user.id },
      });
      customerId = customer.id;

      // CE point est critique : le webhook Stripe retrouve le profil par son
      // `stripe_customer_id`. Si cet enregistrement échoue et qu'on laisse
      // l'artisan payer, l'événement d'activation ne correspondra à aucun
      // profil — il est débité et n'obtient rien. On s'arrête avant le paiement.
      const { error: linkError } = await supabase
        .from("profiles")
        .update({ stripe_customer_id: customerId })
        .eq("id", user.id);
      if (linkError) {
        reportLoadError("checkout_rattachement", linkError);
        return {
          success: false,
          error: "Impossible de préparer le paiement pour l'instant. Réessaie dans un moment — rien n'a été débité.",
        };
      }
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      line_items: [{ price: priceId, quantity: 1 }],
      client_reference_id: user.id,
      subscription_data: { metadata: { user_id: user.id } },
      allow_promotion_codes: true,
      success_url: `${origin}/app/abonnement?checkout=success`,
      cancel_url: `${origin}/app/abonnement?checkout=cancel`,
    });

    if (!session.url) return { success: false, error: "Impossible de créer la session de paiement." };
    return { success: true, url: session.url };
  } catch (err) {
    console.error("[createCheckoutSession]", err);
    return { success: false, error: "La page de paiement n'a pas pu s'ouvrir. Réessaie dans un moment." };
  }
}

/**
 * Crée une session du portail de facturation Stripe (gérer / résilier l'abonnement).
 */
export async function createPortalSession(): Promise<BillingResult> {
  const stripe = getStripe();
  if (!stripe) {
    return { success: false, error: PAIEMENT_INDISPONIBLE };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: SESSION_EXPIREE };

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("stripe_customer_id")
    .eq("id", user.id)
    .maybeSingle();

  // « Aucun abonnement à gérer » dit à un artisan PAYANT qu'il n'a rien —
  // au moment précis où il cherche à changer sa carte ou à résilier.
  if (profileError) {
    reportLoadError("portail_profil", profileError);
    return {
      success: false,
      error: "Impossible d'ouvrir la gestion de ton abonnement pour l'instant. Réessaie dans un moment.",
    };
  }

  if (!profile?.stripe_customer_id) {
    return { success: false, error: "Aucun abonnement à gérer pour le moment." };
  }

  const origin = await getSiteOrigin();

  try {
    const session = await stripe.billingPortal.sessions.create({
      customer: profile.stripe_customer_id,
      return_url: `${origin}/app/abonnement`,
    });
    return { success: true, url: session.url };
  } catch (err) {
    console.error("[createPortalSession]", err);
    return { success: false, error: "Ton espace de facturation n'a pas pu s'ouvrir. Réessaie dans un moment." };
  }
}
