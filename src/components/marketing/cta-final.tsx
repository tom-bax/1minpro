import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function CtaFinal() {
  return (
    <section className="lp-container py-16 sm:py-24">
      <div data-visual-language="chantier-technique" className="lp-cut-corner relative border-2 border-[#102a43] bg-[#102a43] px-6 py-12 text-white sm:px-12 sm:py-14">
        <div className="absolute right-0 top-0 h-6 w-6 border-b-2 border-l-2 border-[#f47a2a]" />
        <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
          <p className="font-mono text-[0.65rem] font-bold uppercase tracking-[0.18em] text-[#55c2c7]">BON POUR ESSAI · SANS ENGAGEMENT</p>
          <h2 className="mx-auto mt-4 max-w-2xl font-heading text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            Le meilleur argument, c&apos;est ton propre devis.
          </h2>
          <p className="mt-4 max-w-xl text-white/65">
            Choisis ton métier, ajoute une photo ou décris un chantier. Aucun compte requis pour voir le résultat.
          </p>
          </div>
          <div className="lg:text-right">
          <Link
            href="/demo"
            className="lp-button-primary group bg-[#f47a2a] text-base"
          >
            Tester 1minpro gratuitement
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <p className="mt-4 font-mono text-[0.58rem] uppercase tracking-[0.1em] text-white/45">3 devis de démo · Sans inscription</p>
          </div>
        </div>
      </div>
    </section>
  );
}
