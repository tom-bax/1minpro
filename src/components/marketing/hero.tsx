import Link from "next/link";
import { Camera, ArrowRight, Check } from "lucide-react";

export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-border bg-gradient-to-b from-secondary/50 to-background">
      <div className="mx-auto grid max-w-6xl gap-14 px-4 pb-20 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
        {/* Colonne texte */}
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            Logiciel de devis pour les artisans du bâtiment
          </span>

          <h1 className="mt-6 font-heading text-4xl font-extrabold leading-[1.05] tracking-tight text-foreground sm:text-6xl">
            Le devis IA calibré sur <span className="text-primary">tes prix</span>, depuis une photo
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
            Photographie ton chantier : l&apos;IA rédige un devis professionnel chiffré sur{" "}
            <strong className="font-semibold text-foreground">tes tarifs réels</strong> — pas une
            bibliothèque de prix génériques. Envoyé, signé et facturé, sans y passer tes soirées.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/signup"
              className="group inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3.5 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Générer mon premier devis
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="#comment"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-card px-6 py-3.5 text-base font-semibold text-foreground transition-colors hover:bg-secondary"
            >
              Voir comment ça marche
            </Link>
          </div>

          <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {["Sans engagement", "Conforme à la loi", "Facture 2026 incluse"].map((item) => (
              <li key={item} className="flex items-center gap-1.5">
                <Check className="h-4 w-4 text-primary" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Colonne visuel — aperçu de devis (sobre, sans effet) */}
        <div className="relative">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-xl shadow-slate-900/5">
            <div className="flex items-center gap-3 border-b border-border pb-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary text-primary">
                <Camera className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs text-muted-foreground">Devis généré depuis une photo</p>
                <p className="text-sm font-semibold text-foreground">Salle de bain · 6 m²</p>
              </div>
              <span className="ml-auto rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                52 s
              </span>
            </div>
            <div className="space-y-2 py-4 text-sm">
              {[
                ["Dépose ancien carrelage", "138,00 €"],
                ["Pose carrelage sol + murs", "492,00 €"],
                ["Étanchéité + ragréage", "210,00 €"],
              ].map(([l, p]) => (
                <div key={l} className="flex justify-between">
                  <span className="text-muted-foreground">{l}</span>
                  <span className="font-medium tabular-nums text-foreground">{p}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between rounded-lg bg-foreground px-4 py-3">
              <span className="text-sm font-bold text-background">Total TTC</span>
              <span className="text-lg font-extrabold tabular-nums text-background">936,00 €</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
