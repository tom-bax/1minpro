import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function CtaFinal() {
  return (
    <section className="lp-container py-16 sm:py-24">
      <div data-visual-language="chantier-humain" className="relative overflow-hidden rounded-xl bg-[#172b3d] px-6 py-12 text-white shadow-[0_18px_50px_rgba(23,43,61,0.16)] sm:px-12 sm:py-14">
        <div className="absolute right-0 top-0 h-8 w-8 border-b border-l border-[#b9562f]" />
        <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
          <p className="font-mono text-[0.65rem] font-bold uppercase tracking-[0.18em] text-[#8eafb0]">BON POUR ESSAI · SANS ENGAGEMENT</p>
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
            className="lp-button-primary group bg-[#b9562f] text-base"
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
