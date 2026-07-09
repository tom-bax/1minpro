import Link from "next/link";
import { Camera, ArrowRight, Check, ScanLine } from "lucide-react";

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden
        className="lp-glow pointer-events-none absolute left-1/2 top-[-6rem] h-72 w-[42rem] -translate-x-1/2"
      />

      <div className="mx-auto grid max-w-6xl gap-14 px-4 pb-20 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
        {/* Colonne texte */}
        <div>
          <span
            className="lp-reveal inline-flex items-center gap-2 rounded-full border border-border bg-card/60 px-3 py-1 text-xs font-medium text-muted-foreground"
            style={{ "--d": "0ms" } as React.CSSProperties}
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
            </span>
            Le logiciel de devis des artisans du bâtiment
          </span>

          <h1
            className="lp-reveal mt-6 font-heading text-5xl font-extrabold leading-[0.98] tracking-tight text-foreground sm:text-7xl"
            style={{ "--d": "80ms" } as React.CSSProperties}
          >
            Un chantier.
            <br />
            Une photo.
            <br />
            <span className="text-primary">Un devis.</span>
          </h1>

          <p
            className="lp-reveal mt-7 max-w-xl text-lg leading-relaxed text-muted-foreground"
            style={{ "--d": "160ms" } as React.CSSProperties}
          >
            Photographie le chantier — l&apos;IA rédige un devis professionnel chiffré sur{" "}
            <strong className="text-foreground">tes prix</strong>, en moins d&apos;une minute. Envoyé,
            signé et facturé pendant que les autres cherchent leur calculette.
          </p>

          <div
            className="lp-reveal mt-9 flex flex-col gap-3 sm:flex-row"
            style={{ "--d": "240ms" } as React.CSSProperties}
          >
            <Link
              href="/signup"
              className="group inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-7 py-4 text-base font-semibold text-primary-foreground shadow-[0_8px_30px_-8px_rgba(0,229,184,0.5)] transition-all hover:shadow-[0_12px_40px_-8px_rgba(0,229,184,0.7)]"
            >
              Générer mon premier devis
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="#comment"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-7 py-4 text-base font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-secondary"
            >
              Voir comment ça marche
            </Link>
          </div>

          <ul
            className="lp-reveal mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground"
            style={{ "--d": "320ms" } as React.CSSProperties}
          >
            {["Sans carte bancaire", "Devis conforme à la loi", "Facture 2026 incluse"].map((item) => (
              <li key={item} className="flex items-center gap-1.5">
                <Check className="h-4 w-4 text-primary" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Colonne visuel — transformation photo → devis */}
        <div
          className="lp-reveal relative"
          style={{ "--d": "200ms" } as React.CSSProperties}
        >
          <div className="relative rounded-3xl border border-border bg-card/70 p-4 backdrop-blur-sm">
            {/* Cadre "photo chantier" avec ligne de scan */}
            <div className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-secondary to-background">
              <div className="flex aspect-[16/10] items-center justify-center">
                <div className="text-center">
                  <Camera className="mx-auto h-10 w-10 text-muted-foreground" />
                  <p className="mt-2 text-xs font-medium text-muted-foreground">
                    Photo du chantier · salle de bain
                  </p>
                </div>
              </div>
              {/* Ligne de scan lumineuse */}
              <div
                aria-hidden
                className="lp-scan absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-primary/40 to-transparent"
              />
              <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 border-t border-border bg-background/70 px-3 py-2 text-xs text-primary backdrop-blur-sm">
                <ScanLine className="h-3.5 w-3.5" />
                Analyse IA — estimation des surfaces…
              </div>
            </div>

            {/* Carte devis "résultat" en surimpression */}
            <div className="mt-3 rounded-2xl border border-primary/30 bg-background/90 p-4 shadow-2xl shadow-black/50">
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <span className="text-sm font-semibold text-foreground">Devis · DV-2026-0042</span>
                <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                  52 s
                </span>
              </div>
              <div className="space-y-1.5 py-3 text-sm">
                {[
                  ["Dépose ancien carrelage", "138 €"],
                  ["Pose carrelage sol + murs", "492 €"],
                  ["Étanchéité + ragréage", "210 €"],
                ].map(([l, p]) => (
                  <div key={l} className="flex justify-between">
                    <span className="text-muted-foreground">{l}</span>
                    <span className="font-medium tabular-nums text-foreground">{p}</span>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between rounded-xl bg-primary px-4 py-2.5">
                <span className="text-sm font-bold text-primary-foreground">Total TTC</span>
                <span className="text-lg font-extrabold tabular-nums text-primary-foreground">936 €</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
