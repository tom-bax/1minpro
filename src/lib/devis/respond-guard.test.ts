import { describe, it, expect } from "vitest";
import { evaluateClientResponse } from "./respond-guard";

// Date de référence fixe → tests d'expiration déterministes.
const NOW = new Date("2026-07-01T12:00:00Z");
const FUTURE = "2026-08-01T12:00:00Z"; // lien encore valide
const PAST = "2026-06-01T12:00:00Z"; // lien expiré

describe("evaluateClientResponse — acceptation", () => {
  it("accepte un devis envoyé, non expiré, avec signature valide", () => {
    const d = evaluateClientResponse({
      action: "accept",
      signature: "Jean Dupont",
      statut: "envoye",
      shareExpiresAt: FUTURE,
      now: NOW,
    });
    expect(d).toEqual({ ok: true, statut: "accepte", signature: "Jean Dupont" });
  });

  it("normalise (trim) la signature", () => {
    const d = evaluateClientResponse({
      action: "accept",
      signature: "  Marie  ",
      statut: "envoye",
      shareExpiresAt: FUTURE,
      now: NOW,
    });
    expect(d).toMatchObject({ ok: true, signature: "Marie" });
  });

  it.each([undefined, null, "", " ", "\n", "A"])(
    "refuse l'acceptation sans nom complet (signature=%o) → validation",
    (sig) => {
      const d = evaluateClientResponse({
        action: "accept",
        signature: sig as string | null | undefined,
        statut: "envoye",
        shareExpiresAt: FUTURE,
        now: NOW,
      });
      expect(d).toMatchObject({ ok: false, code: "validation" });
    }
  );
});

describe("evaluateClientResponse — refus", () => {
  it("refuse un devis envoyé, non expiré, sans exiger de signature", () => {
    const d = evaluateClientResponse({
      action: "refuse",
      statut: "envoye",
      shareExpiresAt: FUTURE,
      now: NOW,
    });
    expect(d).toEqual({ ok: true, statut: "refuse", signature: null });
  });
});

describe("evaluateClientResponse — expiration", () => {
  it("bloque une réponse sur un lien expiré", () => {
    const d = evaluateClientResponse({
      action: "refuse",
      statut: "envoye",
      shareExpiresAt: PAST,
      now: NOW,
    });
    expect(d).toMatchObject({ ok: false, code: "expired" });
  });

  it("un partage sans date d'expiration reste valide", () => {
    const d = evaluateClientResponse({
      action: "refuse",
      statut: "envoye",
      shareExpiresAt: null,
      now: NOW,
    });
    expect(d).toMatchObject({ ok: true, statut: "refuse" });
  });
});

describe("evaluateClientResponse — immuabilité (devis déjà décidé)", () => {
  it("empêche de re-répondre à un devis déjà accepté", () => {
    const d = evaluateClientResponse({
      action: "accept",
      signature: "Jean Dupont",
      statut: "accepte",
      shareExpiresAt: FUTURE,
      now: NOW,
    });
    expect(d).toEqual({
      ok: false,
      error: "Ce devis a déjà été accepté.",
      code: "already",
    });
  });

  it("empêche de re-répondre à un devis déjà refusé", () => {
    const d = evaluateClientResponse({
      action: "accept",
      signature: "Jean Dupont",
      statut: "refuse",
      shareExpiresAt: FUTURE,
      now: NOW,
    });
    expect(d).toMatchObject({
      ok: false,
      error: "Ce devis a déjà été refusé.",
      code: "already",
    });
  });
});

describe("evaluateClientResponse — ordre des contrôles (préservé de l'action)", () => {
  it("la signature manquante prime sur l'expiration", () => {
    const d = evaluateClientResponse({
      action: "accept",
      signature: "",
      statut: "envoye",
      shareExpiresAt: PAST, // expiré
      now: NOW,
    });
    expect(d).toMatchObject({ code: "validation" });
  });

  it("l'expiration prime sur le statut déjà-décidé", () => {
    const d = evaluateClientResponse({
      action: "refuse",
      statut: "accepte", // déjà décidé
      shareExpiresAt: PAST, // ET expiré
      now: NOW,
    });
    expect(d).toMatchObject({ code: "expired" });
  });
});
