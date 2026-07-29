import { NextRequest } from "next/server";
import type Stripe from "stripe";
import * as Sentry from "@sentry/nextjs";
import { getStripe } from "@/lib/billing/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { mapStripeStatus } from "@/lib/billing/subscription";
import {
  eventCreatedIso,
  shouldApplySubscriptionEvent,
} from "@/lib/billing/webhook-ordering";

// Stripe SDK nécessite le runtime Node (signature + crypto), pas l'edge.
export const runtime = "nodejs";

/** Récupère la fin de période courante quelle que soit la version d'API Stripe. */
function getPeriodEndIso(sub: Stripe.Subscription): string | null {
  const item = sub.items?.data?.[0] as { current_period_end?: number } | undefined;
  const ts =
    item?.current_period_end ??
    (sub as unknown as { current_period_end?: number }).current_period_end;
  return ts ? new Date(ts * 1000).toISOString() : null;
}

type ProfileUpdate = {
  abonnement_status?: string;
  stripe_subscription_id?: string | null;
  subscription_period_end?: string | null;
  subscription_updated_at?: string;
};

export async function POST(req: NextRequest) {
  const stripe = getStripe();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !webhookSecret) {
    return Response.json({ error: "Webhook Stripe non configuré" }, { status: 503 });
  }

  const sig = req.headers.get("stripe-signature");
  if (!sig) return Response.json({ error: "Signature manquante" }, { status: 400 });

  const body = await req.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, webhookSecret);
  } catch (err) {
    console.error("[stripe webhook] signature invalide:", err);
    return Response.json({ error: "Signature invalide" }, { status: 400 });
  }

  const admin = createAdminClient();

  // Horodatage de l'ÉVÉNEMENT (pas de traitement) : seul l'ordre côté Stripe fait foi.
  const eventIso = eventCreatedIso(event.created);

  /**
   * Met à jour le profil identifié par son customer Stripe, en ignorant les
   * événements arrivés **hors séquence** (Stripe ne garantit pas l'ordre : un
   * `updated` en retard pourrait réactiver un abonnement déjà résilié).
   */
  async function updateByCustomer(
    customerId: string,
    update: ProfileUpdate,
    /**
     * Repli : identifiant de l'artisan porté par la session Checkout
     * (`client_reference_id`). Il permet de retrouver le profil quand le
     * `stripe_customer_id` n'a jamais été enregistré côté application — sinon
     * l'artisan a payé et son abonnement ne s'active JAMAIS.
     */
    fallbackUserId?: string | null
  ) {
    let { data: profil } = await admin
      .from("profiles")
      .select("id, subscription_updated_at")
      .eq("stripe_customer_id", customerId)
      .maybeSingle();

    // Rattrapage : on retrouve le profil par son identifiant, et on rattache le
    // client Stripe au passage pour que les événements suivants le trouvent.
    if (!profil && fallbackUserId) {
      const { data: parUserId } = await admin
        .from("profiles")
        .select("id, subscription_updated_at")
        .eq("id", fallbackUserId)
        .maybeSingle();
      if (parUserId) {
        profil = parUserId;
        await admin
          .from("profiles")
          .update({ stripe_customer_id: customerId })
          .eq("id", fallbackUserId);
        Sentry.captureMessage("[stripe] client rattaché via client_reference_id", {
          level: "warning",
          tags: { feature: "stripe_webhook", kind: "customer_backfill" },
          extra: { customerId, userId: fallbackUserId, eventType: event.type },
        });
      }
    }

    if (!shouldApplySubscriptionEvent(profil?.subscription_updated_at, eventIso)) {
      console.warn(
        `[stripe webhook] ${event.type} ignoré (hors séquence: ${eventIso} < ${profil?.subscription_updated_at})`
      );
      return;
    }

    update.subscription_updated_at = eventIso;
    const { data: touched, error } = await admin
      .from("profiles")
      .update(update)
      .eq("stripe_customer_id", customerId)
      .select("id");

    if (error) {
      console.error("[stripe webhook] update profil échouée:", error);
      Sentry.captureException(error, {
        tags: { feature: "stripe_webhook", kind: "update_failed" },
        extra: { customerId, eventType: event.type },
      });
      return;
    }

    // Mettre à jour ZÉRO ligne n'est pas une erreur pour Postgres : sans ce
    // contrôle, un paiement encaissé qui ne correspond à aucun profil passait
    // totalement inaperçu. C'est l'incident qu'on ne peut pas se permettre de
    // perdre — l'artisan est débité et n'a rien.
    if (!touched || touched.length === 0) {
      Sentry.captureMessage("[stripe] événement sans profil correspondant", {
        level: "error",
        tags: { feature: "stripe_webhook", kind: "orphan_event" },
        extra: { customerId, eventType: event.type, fallbackUserId },
      });
    }
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const customerId = session.customer as string | null;
        const subscriptionId = session.subscription as string | null;
        if (customerId && subscriptionId) {
          const sub = await stripe.subscriptions.retrieve(subscriptionId);
          await updateByCustomer(
            customerId,
            {
              abonnement_status: mapStripeStatus(sub.status),
              stripe_subscription_id: sub.id,
              subscription_period_end: getPeriodEndIso(sub),
            },
            // Seul cet événement porte l'identifiant de l'artisan : c'est donc
            // ici, à l'activation, que le rattrapage doit avoir lieu.
            session.client_reference_id
          );
        }
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const sub = event.data.object as Stripe.Subscription;
        await updateByCustomer(sub.customer as string, {
          abonnement_status: mapStripeStatus(sub.status),
          stripe_subscription_id: sub.id,
          subscription_period_end: getPeriodEndIso(sub),
        });
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        await updateByCustomer(sub.customer as string, {
          abonnement_status: "canceled",
          stripe_subscription_id: null,
          subscription_period_end: getPeriodEndIso(sub),
        });
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        if (invoice.customer) {
          await updateByCustomer(invoice.customer as string, { abonnement_status: "past_due" });
        }
        break;
      }

      default:
        // Événement non géré — on accuse réception sans erreur.
        break;
    }
  } catch (err) {
    console.error(`[stripe webhook] erreur traitement ${event.type}:`, err);
    return Response.json({ error: "Erreur de traitement" }, { status: 500 });
  }

  return Response.json({ received: true });
}
