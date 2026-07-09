import Link from "next/link";
import { Camera, Sparkles, ArrowRight, Check } from "lucide-react";

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* Halo de marque (Velocity Mint) en fond */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-32 mx-auto h-72 max-w-4xl rounded-full bg-primary/20 blur-[120px]"
      />

      <div className="mx-auto grid max-w-6xl gap-12 px-4 pb-16 pt-16 sm:px-6 sm:pt-24 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
        {/* Colonne texte */}
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            Propulsé par l&apos;IA Claude d&apos;Anthropic
          </span>

          <h1 className="mt-5 font-heading text-4xl font-extrabold leading-[1.05] tracking-tight text-foreground sm:text-6xl">
            Le devis en 1 minute.{" "}
            <span className="text-primary">Depuis une simple photo.</span>
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
            Prends une photo de ton chantier ou décris-le en deux mots : l&apos;IA génère un
            devis professionnel chiffré sur <strong className="text-foreground">tes prix</strong>.
            Envoyé, signé et facturé — pendant que les autres cherchent encore leur calculette.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/signup"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Générer mon premier devis
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="#comment"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-6 py-3.5 text-base font-semibold text-foreground transition-colors hover:bg-secondary"
            >
              Voir comment ça marche
            </Link>
          </div>

          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {["Sans carte bancaire", "Devis conforme à la loi", "Prêt pour la facture 2026"].map(
              (item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-primary" />
                  {item}
                </li>
              )
            )}
          </ul>
        </div>

        {/* Colonne visuel — aperçu de devis stylisé (aucune image externe) */}
        <div className="relative">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-2xl shadow-black/40">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Camera className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs text-muted-foreground">Photo → Devis</p>
                <p className="text-sm font-semibold text-foreground">Salle de bain · 6 m²</p>
              </div>
              <span className="ml-auto rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                généré en 52 s
              </span>
            </div>
            <div className="space-y-2 py-4">
              {[
                { l: "Dépose ancien carrelage", q: "6 m²", p: "138,00 €" },
                { l: "Pose carrelage sol + murs", q: "6 m²", p: "492,00 €" },
                { l: "Étanchéité + ragréage", q: "6 m²", p: "210,00 €" },
              ].map((row) => (
                <div key={row.l} className="flex items-center justify-between text-sm">
                  <span className="text-foreground">{row.l}</span>
                  <span className="tabular-nums text-muted-foreground">{row.q}</span>
                  <span className="w-20 text-right font-medium tabular-nums text-foreground">
                    {row.p}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between rounded-xl bg-primary px-4 py-3">
              <span className="text-sm font-bold text-primary-foreground">Total TTC</span>
              <span className="text-lg font-extrabold tabular-nums text-primary-foreground">
                936,00 €
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
