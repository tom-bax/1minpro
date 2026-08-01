import { describe, expect, it } from "vitest";
import { planWebhookUpdate, suiteWebhook } from "./webhook-plan";

const T0 = "2026-07-28T10:00:00.000Z";
const T1 = "2026-07-28T11:00:00.000Z";

const profil = (updatedAt?: string | null) => ({ id: "artisan-1", subscription_updated_at: updatedAt ?? null });

describe("planWebhookUpdate — le chemin de l'argent, rendu testable", () => {
  it("applique quand le client Stripe identifie déjà l'artisan", () => {
    expect(
      planWebhookUpdate({
        parCustomer: profil(null),
        parUserId: null,
        fallbackUserId: "artisan-1",
        eventIso: T1,
      })
    ).toEqual({ action: "appliquer" });
  });

  // LE défaut fermé en #91 : le webhook ne retrouvait l'artisan que par
  // `stripe_customer_id`. Si ce rattachement manquait, l'événement ne
  // correspondait à AUCUN profil — l'artisan payait et n'obtenait rien.
  it("rattrape via client_reference_id quand le client Stripe est inconnu", () => {
    expect(
      planWebhookUpdate({
        parCustomer: null,
        parUserId: profil(null),
        fallbackUserId: "artisan-1",
        eventIso: T1,
      })
    ).toEqual({ action: "rattacher_puis_appliquer", userId: "artisan-1" });
  });

  it("signale l'orphelin quand aucune piste ne mène à un profil", () => {
    // Un paiement a peut-être été encaissé sans contrepartie : à ne jamais
    // perdre en silence.
    expect(
      planWebhookUpdate({
        parCustomer: null,
        parUserId: null,
        fallbackUserId: "artisan-inconnu",
        eventIso: T1,
      })
    ).toEqual({ action: "orphelin" });
  });

  it("signale l'orphelin aussi quand l'événement ne porte aucune référence", () => {
    // `customer.subscription.updated` n'a pas de `client_reference_id`.
    expect(
      planWebhookUpdate({
        parCustomer: null,
        parUserId: null,
        fallbackUserId: null,
        eventIso: T1,
      })
    ).toEqual({ action: "orphelin" });
  });

  describe("ordre des événements — Stripe ne le garantit pas", () => {
    it("ignore un événement plus ancien que le dernier appliqué", () => {
      // Sans ça, un `updated` en retard réactiverait un abonnement résilié.
      expect(
        planWebhookUpdate({
          parCustomer: profil(T1),
          parUserId: null,
          fallbackUserId: null,
          eventIso: T0,
        })
      ).toEqual({ action: "ignorer_hors_sequence" });
    });

    it("applique un événement du même horodatage (rejeu Stripe)", () => {
      expect(
        planWebhookUpdate({
          parCustomer: profil(T1),
          parUserId: null,
          fallbackUserId: null,
          eventIso: T1,
        })
      ).toEqual({ action: "appliquer" });
    });

    // Subtilité : hors séquence, on ne rattache pas non plus. Sinon un événement
    // périmé viendrait réécrire un rattachement déjà correct.
    it("ne rattache pas sur la foi d'un événement périmé", () => {
      expect(
        planWebhookUpdate({
          parCustomer: null,
          parUserId: profil(T1),
          fallbackUserId: "artisan-1",
          eventIso: T0,
        })
      ).toEqual({ action: "ignorer_hors_sequence" });
    });
  });

  describe("le profil trouvé par customer a toujours priorité", () => {
    it("ne rattache pas quand le client Stripe suffit déjà", () => {
      expect(
        planWebhookUpdate({
          parCustomer: profil(null),
          parUserId: profil(null),
          fallbackUserId: "artisan-1",
          eventIso: T1,
        })
      ).toEqual({ action: "appliquer" });
    });
  });

  describe("robustesse des entrées", () => {
    it("traite undefined comme absent", () => {
      expect(
        planWebhookUpdate({
          parCustomer: undefined,
          parUserId: undefined,
          fallbackUserId: undefined,
          eventIso: T1,
        })
      ).toEqual({ action: "orphelin" });
    });

    it("n'exige pas de rattachement sans identifiant, même si un profil traîne", () => {
      // `parUserId` renseigné sans `fallbackUserId` n'a pas de sens : on ne
      // devine pas à qui rattacher le client Stripe.
      expect(
        planWebhookUpdate({
          parCustomer: null,
          parUserId: profil(null),
          fallbackUserId: null,
          eventIso: T1,
        })
      ).toEqual({ action: "orphelin" });
    });

    it("applique quand l'horodatage stocké est illisible", () => {
      // Un horodatage corrompu ne doit pas bloquer une activation légitime.
      expect(
        planWebhookUpdate({
          parCustomer: profil("pas-une-date"),
          parUserId: null,
          fallbackUserId: null,
          eventIso: T1,
        })
      ).toEqual({ action: "appliquer" });
    });

    it("n'écrase rien quand l'horodatage de l'événement est illisible", () => {
      expect(
        planWebhookUpdate({
          parCustomer: profil(T0),
          parUserId: null,
          fallbackUserId: null,
          eventIso: "pas-une-date",
        })
      ).toEqual({ action: "ignorer_hors_sequence" });
    });
  });
});

describe("suiteWebhook — rejouer ou accuser réception", () => {
  it("fait rejouer Stripe sur une panne", () => {
    // Le cas qui coûte de l'argent : répondre 200 sur une base injoignable
    // faisait perdre l'activation d'un abonnement DÉJÀ payé, sans reprise.
    expect(suiteWebhook("panne")).toBe("rejouer");
  });

  it("accuse réception d'un orphelin avéré", () => {
    // Rejouer n'y changerait rien : aucun profil ne correspond. C'est une
    // alerte à traiter à la main, pas une panne à retenter.
    expect(suiteWebhook("aucun_profil")).toBe("accuser_reception");
  });

  it("accuse réception d'un événement traité", () => {
    expect(suiteWebhook("traite")).toBe("accuser_reception");
  });

  it("ne fait rejouer QUE les pannes", () => {
    const issues = ["traite", "panne", "aucun_profil"] as const;
    const rejoues = issues.filter((i) => suiteWebhook(i) === "rejouer");
    expect(rejoues).toEqual(["panne"]);
  });
});
