"use server";

import { createClient } from "@/lib/supabase/server";
import { getStripe, getProPriceId } from "@/lib/billing/stripe";
import { getSiteOrigin } from "@/lib/url";

export type BillingResult = { success: true; url: string } | { success: false; error: string };

/**
 * Crée une session Stripe Checkout (abonnement Pro) et renvoie l'URL de paiement.
 * Crée le client Stripe si nécessaire et le mémorise sur le profil.
 */
export async function createCheckoutSession(): Promise<BillingResult> {
  const stripe = getStripe();
  const priceId = getProPriceId();
  if (!stripe || !priceId) {
    return { success: false, error: "Le paiement n'est pas encore configuré. Réessaie plus tard." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Non authentifié." };

  const { data: profile } = await supabase
    .from("profiles")
    .select("stripe_customer_id, email_pro, raison_sociale, abonnement_status")
    .eq("id", user.id)
    .single();

  if (profile?.abonnement_status === "active") {
    return { success: false, error: "Tu es déjà abonné au plan Pro." };
  }

  // Réutilise ou crée le client Stripe
  let customerId = profile?.stripe_customer_id ?? null;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: profile?.email_pro ?? user.email ?? undefined,
      name: profile?.raison_sociale ?? undefined,
      metadata: { user_id: user.id },
    });
    customerId = customer.id;
    await supabase.from("profiles").update({ stripe_customer_id: customerId }).eq("id", user.id);
  }

  const origin = await getSiteOrigin();

  try {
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
    return { success: false, error: "Erreur Stripe lors de la création du paiement." };
  }
}

/**
 * Crée une session du portail de facturation Stripe (gérer / résilier l'abonnement).
 */
export async function createPortalSession(): Promise<BillingResult> {
  const stripe = getStripe();
  if (!stripe) {
    return { success: false, error: "Le paiement n'est pas configuré." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Non authentifié." };

  const { data: profile } = await supabase
    .from("profiles")
    .select("stripe_customer_id")
    .eq("id", user.id)
    .single();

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
    return { success: false, error: "Erreur Stripe lors de l'ouverture du portail." };
  }
}
