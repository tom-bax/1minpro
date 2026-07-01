import { describe, it, expect } from "vitest";
import { envSchema } from "./env";

const base = {
  NEXT_PUBLIC_SUPABASE_URL: "https://demo.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
};

describe("envSchema — contrat requis/optionnel", () => {
  it("accepte le minimum requis (Supabase public seul)", () => {
    expect(envSchema.safeParse(base).success).toBe(true);
  });

  it("échoue si une variable requise manque", () => {
    expect(envSchema.safeParse({ NEXT_PUBLIC_SUPABASE_URL: base.NEXT_PUBLIC_SUPABASE_URL }).success).toBe(false);
  });

  it("échoue si l'URL Supabase n'est pas une URL valide", () => {
    expect(envSchema.safeParse({ ...base, NEXT_PUBLIC_SUPABASE_URL: "pas-une-url" }).success).toBe(false);
  });

  it("n'exige PAS les variables à skip gracieux (Anthropic, Resend, Upstash, Stripe)", () => {
    // Absence totale des optionnelles → toujours valide (contrat de résilience).
    expect(envSchema.safeParse(base).success).toBe(true);
  });

  it("accepte les variables optionnelles quand elles sont fournies", () => {
    const res = envSchema.safeParse({
      ...base,
      ANTHROPIC_API_KEY: "sk-ant-xxx",
      STRIPE_SECRET_KEY: "sk_test_xxx",
      SUPABASE_SERVICE_ROLE_KEY: "service-key",
    });
    expect(res.success).toBe(true);
  });

  it("rejette une variable optionnelle présente mais vide", () => {
    // min(1) sur les optionnelles : fournie ⇒ doit être non vide.
    expect(envSchema.safeParse({ ...base, ANTHROPIC_API_KEY: "" }).success).toBe(false);
  });
});
