import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Circle, ArrowRight, PartyPopper } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { getOnboardingStatus } from "@/lib/onboarding-server";

export default async function DemarrerPage() {
  const status = await getOnboardingStatus();
  if (!status) redirect("/login");

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-2">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Démarrer avec 1minpro</h1>
        <p className="mt-1 text-muted-foreground">
          Trois étapes pour que l&apos;IA chiffre sur <strong>tes</strong> prix, pas des tarifs
          génériques.
        </p>
      </div>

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
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${status.progressPct}%` }}
          />
        </div>
      </div>

      {status.isComplete ? (
        <Card className="border-primary/40 bg-primary/5">
          <CardContent className="flex items-center gap-4 py-6">
            <PartyPopper className="h-8 w-8 shrink-0 text-primary" />
            <div>
              <p className="font-semibold text-foreground">Tout est prêt 🎉</p>
              <p className="text-sm text-muted-foreground">
                Ton catalogue est en place — tes prochains devis seront calibrés sur tes prix.
              </p>
            </div>
            <Link href="/app/devis/nouveau" className={cn(buttonVariants(), "ml-auto gap-2")}>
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
                  isNext ? "border-primary/50" : "border-border"
                )}
              >
                <CardContent className="flex items-start gap-4 py-4">
                  <div className="mt-0.5 shrink-0">
                    {step.done ? (
                      <CheckCircle2 className="h-6 w-6 text-primary" />
                    ) : (
                      <Circle className={cn("h-6 w-6", isNext ? "text-primary" : "text-muted-foreground")} />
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
                    <span className="mt-1 shrink-0 text-xs font-medium text-primary">Terminé</span>
                  ) : (
                    <Link
                      href={step.href}
                      className={cn(
                        buttonVariants({ variant: isNext ? "default" : "outline", size: "sm" }),
                        "shrink-0 gap-1.5"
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
