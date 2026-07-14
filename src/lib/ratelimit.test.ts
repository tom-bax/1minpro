import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { resolveRateLimit } from "./ratelimit";

vi.mock("@sentry/nextjs", () => ({
  captureException: vi.fn(),
}));

describe("resolveRateLimit", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("autorise tout quand aucun limiteur n'est configuré (dev)", async () => {
    const verdict = await resolveRateLimit(null, "user-1");
    expect(verdict.allowed).toBe(true);
  });

  it("respecte le verdict du limiteur quand il répond — autorisé", async () => {
    const limiter = {
      limit: vi.fn().mockResolvedValue({
        success: true,
        remaining: 7,
        reset: 1_800_000_000_000,
      }),
    };
    const verdict = await resolveRateLimit(limiter, "user-1");
    expect(verdict.allowed).toBe(true);
    expect(verdict.remaining).toBe(7);
    expect(limiter.limit).toHaveBeenCalledWith("user-1");
  });

  it("respecte le verdict du limiteur quand il répond — bloqué", async () => {
    const limiter = {
      limit: vi.fn().mockResolvedValue({
        success: false,
        remaining: 0,
        reset: 1_800_000_000_000,
      }),
    };
    const verdict = await resolveRateLimit(limiter, "user-1");
    expect(verdict.allowed).toBe(false);
    expect(verdict.remaining).toBe(0);
  });

  it("fail-open quand le limiteur est injoignable — incident prod ENOTFOUND", async () => {
    // Reproduit l'incident du 2026-07-14 : base Upstash supprimée, vars encore
    // présentes dans Vercel → limit() lève, ce qui faisait tomber les 3 features IA.
    const enotfound = Object.assign(new TypeError("fetch failed"), {
      cause: Object.assign(
        new Error("getaddrinfo ENOTFOUND unbiased-kangaroo-102978.upstash.io"),
        { code: "ENOTFOUND" }
      ),
    });
    const limiter = { limit: vi.fn().mockRejectedValue(enotfound) };

    const verdict = await resolveRateLimit(limiter, "user-1");

    // Le produit continue de fonctionner au lieu de renvoyer un 500.
    expect(verdict.allowed).toBe(true);
  });

  it("ne propage jamais l'erreur du limiteur à l'appelant", async () => {
    const limiter = { limit: vi.fn().mockRejectedValue(new Error("boom")) };
    await expect(resolveRateLimit(limiter, "user-1")).resolves.toMatchObject({
      allowed: true,
    });
  });
});
