import { NextRequest } from "next/server";
import type Stripe from "stripe";
import * as Sentry from "@sentry/nextjs";
import { getStripe } from "@/lib/billing/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { mapStripeStatus } from "@/lib/billing/subscription";
import { eventCreatedIso } from "@/lib/billing/webhook-ordering";
import { planWebhookUpdate, suiteWebhook, type IssueWebhook } from "@/lib/billing/webhook-plan";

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

  /**
   * Réponse à Stripe, dérivée de la règle pure : elle seule décide si
   * l'événement doit être rejoué. Un 200 est définitif — l'événement ne
   * reviendra jamais.
   */
  const reponseStripe = (issue: IssueWebhook) =>
    suiteWebhook(issue) === "rejouer"
      ? Response.json({ error: "Erreur de traitement" }, { status: 500 })
      : Response.json({ received: true });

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
  ): Promise<IssueWebhook> {
    const parCustomerRead = await admin
      .from("profiles")
      .select("id, subscription_updated_at")
      .eq("stripe_customer_id", customerId)
      .maybeSingle();
    // Une lecture EN ÉCHEC devenait « aucun profil » : on concluait à un
    // événement orphelin, on répondait 200, et Stripe ne rejouait JAMAIS.
    // L'artisan est débité et son abonnement ne s'active pas — définitivement.
    // Lever ici fait répondre 5xx, et Stripe rejoue avec son propre backoff :
    // c'est exactement le mécanisme prévu pour une panne passagère.
    if (parCustomerRead.error) throw new Error(`lecture profil par customer: ${parCustomerRead.error.message}`);
    const parCustomer = parCustomerRead.data;

    // On ne cherche par identifiant que si le client Stripe n'a rien donné.
    let parUserId = null as { id: string; subscription_updated_at: string | null } | null;
    if (!parCustomer && fallbackUserId) {
      const parUserIdRead = await admin
        .from("profiles")
        .select("id, subscription_updated_at")
        .eq("id", fallbackUserId)
        .maybeSingle();
      if (parUserIdRead.error) throw new Error(`lecture profil par identifiant: ${parUserIdRead.error.message}`);
      parUserId = parUserIdRead.data;
    }

    // Décision isolée et testée (lib/billing/webhook-plan) : c'est le seul
    // chemin du produit qu'on ne peut pas exécuter en test — sa logique, si.
    const plan = planWebhookUpdate({ parCustomer, parUserId, fallbackUserId, eventIso });

    if (plan.action === "orphelin") {
      Sentry.captureMessage("[stripe] événement sans profil correspondant", {
        level: "error",
        tags: { feature: "stripe_webhook", kind: "orphan_event" },
        extra: { customerId, eventType: event.type, fallbackUserId },
      });
      return "aucun_profil";
    }

    if (plan.action === "ignorer_hors_sequence") {
      console.warn(`[stripe webhook] ${event.type} ignoré (hors séquence : ${eventIso})`);
      return "traite";
    }

    if (plan.action === "rattacher_puis_appliquer") {
      // Rattacher AVANT d'appliquer : la mise à jour qui suit filtre sur
      // `stripe_customer_id`. Si ce rattachement échoue, on s'arrête et on
      // alerte — appliquer ensuite ne toucherait aucune ligne, en silence.
      const { error: rattachError } = await admin
        .from("profiles")
        .update({ stripe_customer_id: customerId })
        .eq("id", plan.userId);

      if (rattachError) {
        Sentry.captureException(rattachError, {
          tags: { feature: "stripe_webhook", kind: "backfill_failed" },
          extra: { customerId, userId: plan.userId, eventType: event.type },
        });
        // Renoncer ici perdait l'activation pour de bon : c'est le seul
        // événement qui porte l'identifiant de l'artisan. On laisse Stripe
        // rejouer plutôt que d'accuser réception d'un paiement non appliqué.
        throw new Error(`rattachement du client Stripe: ${rattachError.message}`);
      }

      Sentry.captureMessage("[stripe] client rattaché via client_reference_id", {
        level: "warning",
        tags: { feature: "stripe_webhook", kind: "customer_backfill" },
        extra: { customerId, userId: plan.userId, eventType: event.type },
      });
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
      // Même raison : accuser réception d'un événement qu'on n'a pas appliqué
      // revient à jeter un paiement encaissé.
      throw new Error(`mise à jour du profil: ${error.message}`);
    }

    // Mettre à jour ZÉRO ligne n'est pas une erreur pour Postgres : sans ce
    // contrôle, un paiement encaissé qui ne correspond à aucun profil passait
    // totalement inaperçu. C'est l'incident qu'on ne peut pas se permettre de
    // perdre — l'artisan est débité et n'a rien.
    // La lecture a réussi et aucune ligne n'a bougé : orphelin avéré. Rejouer
    // n'y changerait rien (cf. `suiteWebhook`), et noierait l'alerte qui, elle,
    // demande une intervention.
    if (!touched || touched.length === 0) {
      Sentry.captureMessage("[stripe] événement sans profil correspondant", {
        level: "error",
        tags: { feature: "stripe_webhook", kind: "orphan_event" },
        extra: { customerId, eventType: event.type, fallbackUserId },
      });
      return "aucun_profil";
    }

    return "traite";
  }

  let issue: IssueWebhook = "traite";

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const customerId = session.customer as string | null;
        const subscriptionId = session.subscription as string | null;
        if (customerId && subscriptionId) {
          const sub = await stripe.subscriptions.retrieve(subscriptionId);
          issue = await updateByCustomer(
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
        issue = await updateByCustomer(sub.customer as string, {
          abonnement_status: mapStripeStatus(sub.status),
          stripe_subscription_id: sub.id,
          subscription_period_end: getPeriodEndIso(sub),
        });
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        issue = await updateByCustomer(sub.customer as string, {
          abonnement_status: "canceled",
          stripe_subscription_id: null,
          subscription_period_end: getPeriodEndIso(sub),
        });
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        if (invoice.customer) {
          issue = await updateByCustomer(invoice.customer as string, { abonnement_status: "past_due" });
        }
        break;
      }

      default:
        // Événement non géré — on accuse réception sans erreur.
        break;
    }
  } catch (err) {
    console.error(`[stripe webhook] erreur traitement ${event.type}:`, err);
    Sentry.captureException(err, {
      tags: { feature: "stripe_webhook", kind: "traitement" },
      extra: { eventType: event.type },
    });
    // Toute exception qui remonte ici est une panne (lecture, écriture, appel
    // Stripe). `suiteWebhook` la traduit en 5xx : Stripe rejoue. C'est la seule
    // reprise possible sur ce chemin — une fois l'événement acquitté, il ne
    // revient jamais, et un abonnement payé resterait inactif pour toujours.
    return reponseStripe("panne");
  }

  return reponseStripe(issue);
}
