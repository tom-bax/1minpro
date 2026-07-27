import { describe, it, expect } from "vitest";
import { eventCreatedIso, shouldApplySubscriptionEvent } from "./webhook-ordering";

const T1 = "2026-07-20T10:00:00.000Z"; // ancien
const T2 = "2026-07-20T10:05:00.000Z"; // récent

describe("eventCreatedIso", () => {
  it("convertit les secondes epoch Stripe en ISO", () => {
    const iso = "2026-07-20T12:00:00.000Z";
    const epochSeconds = Date.parse(iso) / 1000;
    expect(eventCreatedIso(epochSeconds)).toBe(iso);
  });

  it("interprète bien des SECONDES (pas des millisecondes)", () => {
    // Garde-fou : une confusion s/ms décalerait tous les horodatages de ×1000.
    expect(eventCreatedIso(0)).toBe("1970-01-01T00:00:00.000Z");
    expect(eventCreatedIso(1)).toBe("1970-01-01T00:00:01.000Z");
  });
});

describe("shouldApplySubscriptionEvent — ordre des webhooks", () => {
  it("applique le tout premier événement (aucun horodatage stocké)", () => {
    expect(shouldApplySubscriptionEvent(null, T1)).toBe(true);
    expect(shouldApplySubscriptionEvent(undefined, T1)).toBe(true);
  });

  it("applique un événement plus récent que le dernier appliqué", () => {
    expect(shouldApplySubscriptionEvent(T1, T2)).toBe(true);
  });

  it("IGNORE un événement plus ancien — scénario de la résiliation annulée", () => {
    // deleted (T2) traité, puis un updated(active) retardataire (T1) arrive :
    // sans garde, l'artisan récupérerait un accès Pro qu'il ne paie plus.
    expect(shouldApplySubscriptionEvent(T2, T1)).toBe(false);
  });

  it("applique un événement au même horodatage (rejeu inoffensif, idempotent)", () => {
    expect(shouldApplySubscriptionEvent(T1, T1)).toBe(true);
  });

  it("applique quand l'horodatage stocké est illisible (ne bloque pas à tort)", () => {
    expect(shouldApplySubscriptionEvent("pas-une-date", T1)).toBe(true);
  });

  it("refuse quand l'horodatage de l'événement est illisible (ne prend pas de risque)", () => {
    expect(shouldApplySubscriptionEvent(T1, "pas-une-date")).toBe(false);
  });

  it("séquence réaliste : created → updated → deleted, puis rejeu du updated", () => {
    const created = "2026-07-20T10:00:00.000Z";
    const updated = "2026-07-20T10:01:00.000Z";
    const deleted = "2026-07-20T10:02:00.000Z";

    let stored: string | null = null;
    for (const e of [created, updated, deleted]) {
      expect(shouldApplySubscriptionEvent(stored, e)).toBe(true);
      stored = e;
    }
    // Le rejeu tardif de `updated` ne doit PAS ressusciter l'abonnement.
    expect(shouldApplySubscriptionEvent(stored, updated)).toBe(false);
  });
});
