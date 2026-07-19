import Link from "next/link";
import { Sparkles, AlertTriangle, ArrowRight } from "lucide-react";
import type { OnboardingStatus } from "@/lib/onboarding";

/**
 * Bannière d'onboarding, rendue côté serveur (markup + Link, aucun état client).
 *
 * - `context="generation"` : garde-fou **non bloquant** avant de générer un devis
 *   sans prix configurés (l'IA utiliserait des tarifs génériques).
 * - `context="dashboard"` : nudge doux tant que l'onboarding n'est pas terminé.
 *
 * Ne rend rien quand il n'y a plus rien à signaler (prêt / complet).
 */
export function OnboardingBanner({
  status,
  context,
}: {
  status: OnboardingStatus;
  context: "generation" | "dashboard";
}) {
  if (context === "generation") {
    if (status.isReadyToQuote) return null;
    return (
      <Link
        href="/app/demarrer"
        className="flex items-start gap-3 rounded-sm border border-[var(--brand-signal)]/45 bg-[var(--brand-signal)]/[0.07] p-4 text-foreground transition-colors hover:bg-[var(--brand-signal)]/[0.11]"
      >
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
        <span className="text-sm">
          <strong>Tes prix ne sont pas encore configurés.</strong> L&apos;IA va chiffrer avec
          des tarifs génériques. Configure tes prix (2 min) pour des devis calibrés sur les tiens.
        </span>
        <ArrowRight className="ml-auto mt-0.5 h-4 w-4 shrink-0" />
      </Link>
    );
  }

  // context === "dashboard"
  if (status.isComplete) return null;
  const next = status.nextStep;
  return (
    <Link
      href="/app/demarrer"
      className="flex items-center gap-4 rounded-sm border border-[var(--brand-action-bright)]/35 bg-[var(--brand-action-bright)]/[0.06] p-4 transition-colors hover:bg-[var(--brand-action-bright)]/[0.1]"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-[var(--brand-action-bright)]/30 bg-[var(--brand-action-bright)]/10">
        <Sparkles className="h-5 w-5 text-[var(--brand-action-bright)]" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">
          Configure 1minpro pour chiffrer sur TES prix
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            {status.doneCount}/{status.total} étapes
          </span>
        </p>
        {next ? (
          <p className="truncate text-sm text-muted-foreground">
            Prochaine étape : {next.titre}
          </p>
        ) : null}
      </div>
      <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-[var(--brand-action-bright)]" />
    </Link>
  );
}
