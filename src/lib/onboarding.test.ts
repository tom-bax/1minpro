import { describe, it, expect } from "vitest";
import { computeOnboardingStatus, readCounters } from "@/lib/onboarding";

describe("computeOnboardingStatus", () => {
  it("nouvel artisan : rien de fait, pas prêt à chiffrer, prochaine étape = taux horaire", () => {
    const s = computeOnboardingStatus({ tauxHoraire: null, nbPrestations: 0, nbDevis: 0, siret: null });
    expect(s.doneCount).toBe(0);
    expect(s.isReadyToQuote).toBe(false);
    expect(s.isComplete).toBe(false);
    expect(s.nextStep?.key).toBe("taux_horaire");
    expect(s.progressPct).toBe(0);
  });

  it("taux horaire seul : pas encore prêt à chiffrer (catalogue vide)", () => {
    const s = computeOnboardingStatus({ tauxHoraire: 45, nbPrestations: 0, nbDevis: 0, siret: null });
    expect(s.isReadyToQuote).toBe(false);
    expect(s.nextStep?.key).toBe("catalogue");
  });

  it("taux horaire + catalogue : prêt à chiffrer sur SES prix", () => {
    const s = computeOnboardingStatus({ tauxHoraire: 45, nbPrestations: 12, nbDevis: 0, siret: null });
    expect(s.isReadyToQuote).toBe(true);
    expect(s.isComplete).toBe(false);
    expect(s.nextStep?.key).toBe("premier_devis");
    expect(s.progressPct).toBe(50); // 2 étapes faites sur 4
  });

  it("catalogue rempli SANS taux horaire : déjà prêt à chiffrer sur SES prix (#38)", () => {
    // Aligné sur generate.ts : le catalogue non vide suffit à activer le calibrage.
    const s = computeOnboardingStatus({ tauxHoraire: null, nbPrestations: 8, nbDevis: 0, siret: null });
    expect(s.isReadyToQuote).toBe(true);
    expect(s.steps[0].done).toBe(false); // le taux reste une étape non faite (recommandée)
    expect(s.nextStep?.key).toBe("taux_horaire");
  });

  it("tout fait : complet, plus de prochaine étape", () => {
    const s = computeOnboardingStatus({ tauxHoraire: 45, nbPrestations: 12, nbDevis: 3, siret: "12345678901234" });
    expect(s.isComplete).toBe(true);
    expect(s.isReadyToQuote).toBe(true);
    expect(s.nextStep).toBeNull();
    expect(s.progressPct).toBe(100);
  });

  // Le SIRET conditionne l'édition du PDF ET l'envoi au client. Sans étape
  // dédiée, l'artisan ne découvrait le blocage qu'au moment d'envoyer, son
  // devis prêt sous les yeux.
  it("réclame le SIRET, sinon rien ne peut sortir", () => {
    const sans = computeOnboardingStatus({
      tauxHoraire: 45, nbPrestations: 12, nbDevis: 3, siret: null,
    });
    expect(sans.canDeliver).toBe(false);
    expect(sans.isComplete).toBe(false);
    expect(sans.nextStep?.key).toBe("identite");
    expect(sans.nextStep?.href).toBe("/app/profil");

    const avec = computeOnboardingStatus({
      tauxHoraire: 45, nbPrestations: 12, nbDevis: 3, siret: "12345678901234",
    });
    expect(avec.canDeliver).toBe(true);
    expect(avec.isComplete).toBe(true);
  });

  it("place l'étape entreprise APRÈS le premier devis", () => {
    // On peut chiffrer sans SIRET : exiger l'administratif avant d'avoir vu le
    // produit marcher ferait perdre l'artisan.
    const s = computeOnboardingStatus({
      tauxHoraire: null, nbPrestations: 0, nbDevis: 0, siret: null,
    });
    expect(s.steps.map((e) => e.key)).toEqual([
      "taux_horaire", "catalogue", "premier_devis", "identite",
    ]);
  });

  it("ne prend pas un SIRET vide ou blanc pour un SIRET", () => {
    const base = { tauxHoraire: 45, nbPrestations: 1, nbDevis: 1 };
    expect(computeOnboardingStatus({ ...base, siret: "" }).canDeliver).toBe(false);
    expect(computeOnboardingStatus({ ...base, siret: "   " }).canDeliver).toBe(false);
  });

  it("chiffrer et livrer sont deux capacités distinctes", () => {
    // Catalogue rempli mais pas de SIRET : il peut chiffrer sur SES prix,
    // il ne peut rien envoyer.
    const s = computeOnboardingStatus({
      tauxHoraire: null, nbPrestations: 8, nbDevis: 0, siret: null,
    });
    expect(s.isReadyToQuote).toBe(true);
    expect(s.canDeliver).toBe(false);
  });

  it("taux horaire à 0 ou négatif ne compte pas comme fait", () => {
    expect(computeOnboardingStatus({ tauxHoraire: 0, nbPrestations: 1, nbDevis: 0, siret: null }).steps[0].done).toBe(false);
    expect(computeOnboardingStatus({ tauxHoraire: -5, nbPrestations: 1, nbDevis: 0, siret: null }).steps[0].done).toBe(false);
  });
});

describe("readCounters — un compteur illisible n'est pas un compteur à zéro", () => {
  const ok = (n: number) => ({ count: n, error: null });

  it("rend les compteurs quand les deux sont lus", () => {
    expect(readCounters(ok(3), ok(12))).toEqual({ nbPrestations: 3, nbDevis: 12 });
  });

  it("accepte un vrai zéro : un compte réellement neuf reste détecté", () => {
    expect(readCounters(ok(0), ok(0))).toEqual({ nbPrestations: 0, nbDevis: 0 });
  });

  // LE défaut corrigé : avec `?? 0`, un artisan installé passait pour un compte
  // vierge — dashboard redirigé vers /app/demarrer, bannière de mise en route
  // ressuscitée sur toutes les pages.
  it("renonce dès qu'un compteur est illisible", () => {
    expect(readCounters({ count: null, error: null }, ok(12))).toBeNull();
    expect(readCounters(ok(3), { count: null, error: null })).toBeNull();
    expect(readCounters({ count: 3, error: { message: "réseau" } }, ok(12))).toBeNull();
    expect(readCounters(ok(3), { count: 12, error: { message: "réseau" } })).toBeNull();
  });

  it("renonce sur un compteur aberrant", () => {
    expect(readCounters(ok(-1), ok(0))).toBeNull();
  });
});
