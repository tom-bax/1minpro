import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function CtaFinal() {
  return (
    <section className="lp-container py-16 sm:py-20">
      <div className="relative overflow-hidden rounded-[1.75rem] bg-[#102a43] px-6 py-14 text-center text-white sm:px-12 sm:py-16">
        <div className="absolute -right-12 -top-16 h-52 w-52 rounded-full border-[32px] border-[#f47a2a]/20" />
        <div className="absolute -bottom-24 -left-16 h-56 w-56 rounded-full border-[38px] border-[#55c2c7]/10" />
        <div className="relative">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#55c2c7]">Essaie sur du réel</p>
          <h2 className="mx-auto mt-4 max-w-2xl font-heading text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            Le meilleur argument, c&apos;est ton propre devis.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-white/65">
            Choisis ton métier, ajoute une photo ou décris un chantier. Aucun compte requis pour voir le résultat.
          </p>
          <Link
            href="/demo"
            className="group mt-8 inline-flex items-center justify-center gap-2 rounded-xl bg-[#f47a2a] px-7 py-4 text-base font-bold text-[#102a43] transition-transform hover:-translate-y-0.5"
          >
            Tester 1minpro gratuitement
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <p className="mt-3 text-sm text-white/45">3 devis de démo · Sans inscription · Sur mobile et ordinateur</p>
        </div>
      </div>
    </section>
  );
}
