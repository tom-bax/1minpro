import Link from "next/link";
import { CheckCircle2, Circle, ArrowRight, PartyPopper } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { getOnboardingStatus } from "@/lib/onboarding-server";
import { PageHeader } from "@/components/app/page-header";
import { LoadErrorState } from "@/components/app/load-error-state";

const primaryActionClass =
  "bg-[var(--brand-signal)] text-white shadow-[0_10px_30px_rgba(244,122,42,0.22)] hover:bg-[#dc641c]";

export default async function DemarrerPage() {
  const status = await getOnboardingStatus();

  // Statut indisponible ≠ session expirée. L'authentification est déjà assurée
  // par le layout (app) ; renvoyer vers /login sur une simple coupure
  // déconnecterait l'artisan sans raison. On affiche l'échec de chargement.
  if (!status) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <PageHeader
          eyebrow="MISE EN ROUTE"
          title="Prépare ton compagnon"
          description={<>Trois étapes pour que 1minpro chiffre sur <strong className="text-foreground">tes</strong> prix, pas sur des tarifs génériques.</>}
        />
        <LoadErrorState quoi="ta mise en route" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        eyebrow="MISE EN ROUTE"
        title="Prépare ton compagnon"
        description={<>Trois étapes pour que 1minpro chiffre sur <strong className="text-foreground">tes</strong> prix, pas sur des tarifs génériques.</>}
      />

      {/* Barre de progression */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium text-foreground">
            {status.doneCount} / {status.total} étapes
          </span>
          <span className="text-muted-foreground">{status.progressPct} %</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-[var(--brand-signal)] transition-all"
            style={{ width: `${status.progressPct}%` }}
          />
        </div>
      </div>

      {status.isComplete ? (
        <Card className="border-[var(--brand-action-bright)]/40 bg-[var(--brand-action-bright)]/[0.06]">
          <CardContent className="flex flex-col items-start gap-4 py-6 sm:flex-row sm:items-center">
            <PartyPopper className="h-8 w-8 shrink-0 text-[var(--brand-action-bright)]" />
            <div>
              <p className="font-semibold text-foreground">Tout est prêt 🎉</p>
              <p className="text-sm text-muted-foreground">
                Ton catalogue est en place — tes prochains devis seront calibrés sur tes prix.
              </p>
            </div>
            <Link href="/app/devis/nouveau" className={cn(buttonVariants(), primaryActionClass, "sm:ml-auto gap-2")}>
              Nouveau devis
              <ArrowRight className="h-4 w-4" />
            </Link>
          </CardContent>
        </Card>
      ) : null}

      <ol className="space-y-3">
        {status.steps.map((step, i) => {
          const isNext = status.nextStep?.key === step.key;
          return (
            <li key={step.key}>
              <Card
                className={cn(
                  step.done && "opacity-70",
                  isNext ? "border-[var(--brand-signal)]/50" : "border-border"
                )}
              >
                <CardContent className="flex flex-wrap items-start gap-4 py-4 sm:flex-nowrap">
                  <div className="mt-0.5 shrink-0">
                    {step.done ? (
                      <CheckCircle2 className="h-6 w-6 text-[var(--brand-action-bright)]" />
                    ) : (
                      <Circle className={cn("h-6 w-6", isNext ? "text-[var(--brand-signal-texte)]" : "text-muted-foreground")} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground">
                      <span className="mr-1 tabular-nums text-muted-foreground">{i + 1}.</span>
                      {step.titre}
                    </p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{step.description}</p>
                  </div>
                  {step.done ? (
                    <span className="mt-1 shrink-0 text-xs font-medium text-[var(--brand-action-bright)]">Terminé</span>
                  ) : (
                    <Link
                      href={step.href}
                      className={cn(
                        buttonVariants({ variant: isNext ? "default" : "outline", size: "sm" }),
                        "ml-10 shrink-0 gap-1.5 sm:ml-0",
                        isNext && primaryActionClass,
                      )}
                    >
                      {step.cta}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </CardContent>
              </Card>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
