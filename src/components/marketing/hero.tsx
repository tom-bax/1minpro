import Link from "next/link";
import { ArrowRight, Zap } from "lucide-react";

export function Hero() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-background to-white py-24 md:py-32">
      <div className="container mx-auto max-w-5xl px-4 text-center">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-sm text-muted-foreground shadow-sm">
          <Zap className="h-3.5 w-3.5 text-amber-500" />
          Propulsé par l&apos;IA Claude d&apos;Anthropic
        </div>

        <h1 className="mb-6 text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl md:text-6xl">
          Génère tes devis en{" "}
          <span className="text-primary">1 minute</span>{" "}
          avec l&apos;IA
        </h1>

        <p className="mx-auto mb-10 max-w-2xl text-lg text-muted-foreground md:text-xl">
          Décris ton chantier, l&apos;IA génère un devis professionnel complet.
          Envoie-le à ton client en un clic. Signé et payé plus vite.
        </p>

        <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
          <Link
            href="/signup"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-base font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Essai gratuit 14 jours
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="#comment-ca-marche"
            className="inline-flex items-center rounded-lg border border-border bg-card px-6 py-3 text-base font-medium text-foreground hover:bg-card transition-colors"
          >
            Voir comment ça marche
          </Link>
        </div>

        <p className="mt-4 text-sm text-muted-foreground">
          Sans carte bancaire · Annulation immédiate
        </p>
      </div>
    </section>
  );
}
