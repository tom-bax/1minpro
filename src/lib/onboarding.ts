/**
 * First-run onboarding — couche pure (aucune I/O), testable.
 *
 * Objectif : qu'un artisan ne génère jamais son premier devis avec des prix
 * génériques sans le savoir. Le wedge « TES prix » ne s'active que si `taux_horaire`
 * est renseigné **et** le catalogue non vide (cf. `generate.ts`) → c'est exactement
 * `isReadyToQuote`. Le statut alimente la page /app/demarrer, le garde-fou de
 * génération, le nudge dashboard et l'entrée de sidebar.
 */

export type OnboardingInput = {
  tauxHoraire: number | null;
  nbPrestations: number;
  nbDevis: number;
  /** SIRET du profil — conditionne l'édition du PDF ET l'envoi au client. */
  siret: string | null;
};

export type OnboardingStepKey =
  | "taux_horaire"
  | "catalogue"
  | "premier_devis"
  | "identite";

export type OnboardingStep = {
  key: OnboardingStepKey;
  titre: string;
  description: string;
  href: string;
  cta: string;
  done: boolean;
};

export type OnboardingStatus = {
  steps: OnboardingStep[];
  doneCount: number;
  total: number;
  /**
   * Catalogue non vide → la génération chiffre sur les prix de l'artisan.
   * Aligné sur le gate de `generate.ts` (depuis #38, le taux horaire n'est PLUS requis :
   * les prestations importées portent déjà leur prix). Le taux reste une étape utile
   * mais ne conditionne pas la capacité à chiffrer sur SES prix.
   */
  isReadyToQuote: boolean;
  /**
   * L'artisan peut-il LIVRER un devis — éditer le PDF et l'envoyer au client ?
   *
   * Distinct de `isReadyToQuote` : on peut chiffrer sans SIRET (le devis
   * s'enregistre), mais rien ne peut sortir. Sans cette étape, l'artisan ne
   * découvrait le blocage qu'au moment d'envoyer, devis prêt sous les yeux.
   */
  canDeliver: boolean;
  /** Toutes les étapes faites (y compris le 1er devis). */
  isComplete: boolean;
  /** Première étape non faite, ou `null` si tout est fait. */
  nextStep: OnboardingStep | null;
  progressPct: number;
};

/** Ce qu'on retient d'un `count: "exact"` Supabase. */
export type CountResult = { count: number | null; error: unknown };

/**
 * Compteurs exploitables, ou `null` si l'un d'eux est illisible.
 *
 * Un compteur qu'on n'a pas pu lire n'est **pas** un compteur à zéro. Avec un
 * `?? 0`, une simple coupure fait passer un artisan installé pour un compte
 * vierge : le dashboard le redirige vers l'onboarding et la bannière de mise en
 * route réapparaît partout. `null` remonte l'ignorance au lieu de l'inventer.
 */
export function readCounters(
  prestations: CountResult,
  devis: CountResult
): { nbPrestations: number; nbDevis: number } | null {
  if (prestations.error || devis.error) return null;
  if (typeof prestations.count !== "number" || typeof devis.count !== "number") return null;
  if (prestations.count < 0 || devis.count < 0) return null;
  return { nbPrestations: prestations.count, nbDevis: devis.count };
}

export function computeOnboardingStatus(input: OnboardingInput): OnboardingStatus {
  const tauxDone = input.tauxHoraire != null && input.tauxHoraire > 0;
  const catalogueDone = input.nbPrestations > 0;
  const devisDone = input.nbDevis > 0;
  const identiteDone = (input.siret ?? "").trim().length > 0;

  const steps: OnboardingStep[] = [
    {
      key: "taux_horaire",
      titre: "Règle ton taux horaire",
      description:
        "Il sert à calculer automatiquement le prix de ta main d'œuvre sur chaque devis.",
      href: "/app/profil",
      cta: "Renseigner mon taux",
      done: tauxDone,
    },
    {
      key: "catalogue",
      titre: "Importe tes prix",
      description:
        "Colle ta grille tarifaire : l'IA chiffrera sur TES prix, pas des tarifs génériques.",
      href: "/app/prestations",
      cta: "Importer mes prix",
      done: catalogueDone,
    },
    {
      key: "premier_devis",
      titre: "Crée ton premier devis",
      description:
        "Décris un chantier ou prends une photo — ton premier devis en une minute.",
      href: "/app/devis/nouveau",
      cta: "Nouveau devis",
      done: devisDone,
    },
    // Placée APRÈS le premier devis, volontairement : on peut chiffrer sans
    // SIRET, et exiger l'administratif avant d'avoir vu le produit marcher
    // ferait perdre l'artisan. Mais elle doit figurer dans la liste, sinon il
    // ne découvre le blocage qu'au moment d'envoyer — devis prêt sous les yeux.
    {
      key: "identite",
      titre: "Complète ton entreprise",
      description:
        "Ton SIRET identifie l'entreprise qui s'engage. Sans lui, impossible d'éditer le PDF ni d'envoyer le devis à ton client.",
      href: "/app/profil",
      cta: "Renseigner mon SIRET",
      done: identiteDone,
    },
  ];

  const doneCount = steps.filter((s) => s.done).length;

  return {
    steps,
    doneCount,
    total: steps.length,
    isReadyToQuote: catalogueDone,
    canDeliver: identiteDone,
    isComplete: doneCount === steps.length,
    nextStep: steps.find((s) => !s.done) ?? null,
    progressPct: Math.round((doneCount / steps.length) * 100),
  };
}
