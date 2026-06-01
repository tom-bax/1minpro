import { describe, it, expect, vi, afterEach } from "vitest";
import {
  renderDevisShareEmail,
  renderDevisDecisionEmail,
  sendDevisShareEmail,
} from "./email";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("renderDevisShareEmail", () => {
  const base = {
    to: "client@test.fr",
    clientNom: "Jean Dupont",
    artisanNom: "Bati Pro",
    numero: "DEV-2026-001",
    totalTtc: 1234.5,
    shareUrl: "https://1minpro.com/devis/abc",
    validiteJours: 30,
  };

  it("contient le nom du client, l'artisan, le numero et le lien", () => {
    const html = renderDevisShareEmail(base);
    expect(html).toContain("Jean Dupont");
    expect(html).toContain("Bati Pro");
    expect(html).toContain("DEV-2026-001");
    expect(html).toContain("https://1minpro.com/devis/abc");
    // toLocaleString('fr-FR') separe les milliers par une espace insecable etroite,
    // matchee par \s en JS regex.
    expect(html).toMatch(/1\s234,50\s.\s?/u);
    expect(html).toContain("234,50");
  });

  it("echappe le HTML pour eviter l'injection", () => {
    const html = renderDevisShareEmail({ ...base, clientNom: "<script>alert(1)</script>" });
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("inclut le message personnalise quand fourni", () => {
    const html = renderDevisShareEmail({ ...base, message: "Bonjour, voici votre devis" });
    expect(html).toContain("Bonjour, voici votre devis");
  });
});

describe("renderDevisDecisionEmail", () => {
  const base = {
    to: "artisan@test.fr",
    artisanNom: "Bati Pro",
    clientNom: "Jean Dupont",
    numero: "DEV-2026-001",
    totalTtc: 1000,
    dashboardUrl: "https://1minpro.com/app/devis/x",
    accepte: true,
  };

  it("affiche le bon titre pour une acceptation", () => {
    expect(renderDevisDecisionEmail(base)).toContain("Devis accept");
  });
  it("affiche le bon titre pour un refus", () => {
    expect(renderDevisDecisionEmail({ ...base, accepte: false })).toContain("Devis refus");
  });
});

describe("sendDevisShareEmail", () => {
  it("est ignore proprement quand RESEND_API_KEY est absent", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const res = await sendDevisShareEmail({
      to: "client@test.fr",
      clientNom: "Jean",
      artisanNom: "Bati Pro",
      numero: "DEV-2026-001",
      totalTtc: 100,
      shareUrl: "https://1minpro.com/devis/abc",
      validiteJours: 30,
    });
    expect(res).toEqual({ sent: false, skipped: true });
  });
});
