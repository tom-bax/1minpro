import { describe, it, expect } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import { createAnthropicClient, isTimeoutError, AI_TIMEOUT_MESSAGE } from "./client";
import { AI_MAX_RETRIES, AI_TIMEOUT_MS } from "./config";

describe("createAnthropicClient", () => {
  it("applique toujours un délai maximal et la politique de reprise", () => {
    const client = createAnthropicClient("sk-test", 12_345);
    expect(client.timeout).toBe(12_345);
    expect(client.maxRetries).toBe(AI_MAX_RETRIES);
  });

  it("chaque usage déclare un délai fini et raisonnable", () => {
    for (const [usage, ms] of Object.entries(AI_TIMEOUT_MS)) {
      expect(Number.isFinite(ms), usage).toBe(true);
      expect(ms, usage).toBeGreaterThan(5_000); // pas de coupure prématurée
      expect(ms, usage).toBeLessThanOrEqual(120_000); // pas d'attente infinie
    }
  });

  it("la démo coupe plus tôt que la génération authentifiée (repli déterministe)", () => {
    expect(AI_TIMEOUT_MS.demo).toBeLessThan(AI_TIMEOUT_MS.generateDevis);
  });
});

describe("isTimeoutError", () => {
  it("reconnaît le timeout de connexion du SDK Anthropic", () => {
    const err = new Anthropic.APIConnectionTimeoutError({ message: "Request timed out." });
    expect(isTimeoutError(err)).toBe(true);
  });

  it("reconnaît une coupure réseau du SDK", () => {
    const err = new Anthropic.APIConnectionError({ message: "Connection error." });
    expect(isTimeoutError(err)).toBe(true);
  });

  it("reconnaît une annulation AbortController", () => {
    const err = Object.assign(new Error("The operation was aborted"), { name: "AbortError" });
    expect(isTimeoutError(err)).toBe(true);
  });

  it.each(["Request timed out", "socket TIMEOUT", "aborted by user"])(
    "reconnaît le message « %s » quelle que soit la casse",
    (message) => {
      expect(isTimeoutError(new Error(message))).toBe(true);
    }
  );

  it("ne confond pas une erreur métier avec un timeout", () => {
    expect(isTimeoutError(new Error("invalid_request_error: max_tokens too large"))).toBe(false);
    expect(isTimeoutError(new Error("Devis IA vide"))).toBe(false);
  });

  it("tolère les valeurs non-Error sans lever", () => {
    expect(isTimeoutError(null)).toBe(false);
    expect(isTimeoutError(undefined)).toBe(false);
    expect(isTimeoutError("boom")).toBe(false);
    expect(isTimeoutError({ nope: true })).toBe(false);
  });
});

describe("AI_TIMEOUT_MESSAGE", () => {
  it("est actionnable et sans jargon technique", () => {
    expect(AI_TIMEOUT_MESSAGE).toMatch(/réessaie/i);
    expect(AI_TIMEOUT_MESSAGE.toLowerCase()).not.toContain("timeout");
    expect(AI_TIMEOUT_MESSAGE.toLowerCase()).not.toContain("anthropic");
    expect(AI_TIMEOUT_MESSAGE).not.toMatch(/API|SDK|500|504/);
  });
});
