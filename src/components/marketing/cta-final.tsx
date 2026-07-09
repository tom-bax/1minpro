import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function CtaFinal() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="relative overflow-hidden rounded-3xl border border-primary/40 bg-primary/10 px-6 py-14 text-center">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -bottom-20 mx-auto h-56 max-w-2xl rounded-full bg-primary/25 blur-[100px]"
        />
        <div className="relative">
          <h2 className="mx-auto max-w-2xl font-heading text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            Ton prochain devis, prêt avant ton prochain café
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
            Rejoins les artisans qui chiffrent en une minute et se font payer plus vite.
          </p>
          <Link
            href="/signup"
            className="mt-8 inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-7 py-4 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Générer mon premier devis — gratuit
            <ArrowRight className="h-4 w-4" />
          </Link>
          <p className="mt-3 text-sm text-muted-foreground">Sans carte bancaire · Résiliable à tout moment</p>
        </div>
      </div>
    </section>
  );
}
