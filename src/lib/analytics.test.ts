import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const trackMock = vi.fn();
vi.mock("@vercel/analytics", () => ({
  track: (...args: unknown[]) => trackMock(...args),
}));

import { trackConversion } from "./analytics";

describe("trackConversion", () => {
  beforeEach(() => {
    trackMock.mockReset();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("transmet l'event de conversion à Vercel Analytics", () => {
    trackConversion("devis_generated");
    expect(trackMock).toHaveBeenCalledWith("devis_generated", undefined);
  });

  it("transmet les propriétés fournies", () => {
    trackConversion("checkout_started", { plan: "pro", price_cents: 1900 });
    expect(trackMock).toHaveBeenCalledWith("checkout_started", {
      plan: "pro",
      price_cents: 1900,
    });
  });

  it("est un no-op silencieux si l'analytics échoue — ne casse jamais le flux", () => {
    trackMock.mockImplementation(() => {
      throw new Error("analytics indisponible");
    });
    expect(() => trackConversion("signup_completed")).not.toThrow();
  });

  it("couvre toutes les étapes clés du funnel", () => {
    const events = [
      "signup_completed",
      "prestations_imported",
      "devis_generated",
      "devis_sent",
      "devis_accepted",
      "checkout_started",
    ] as const;
    for (const e of events) trackConversion(e);
    expect(trackMock).toHaveBeenCalledTimes(events.length);
  });
});
