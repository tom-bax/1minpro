import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, Mic, ShieldCheck } from "lucide-react";

const REASSURANCE = ["Pensé pour l’artisan seul", "3 devis gratuits", "Sans carte bancaire"];

export function Hero() {
  return (
    <section
      data-visual-language="chantier-humain"
      className="relative overflow-hidden border-b border-[#d4d1c8] bg-[#f4f1ea]"
    >
      <div className="lp-container py-4 sm:py-5">
        <div className="lp-dimension-line">COTE GÉNÉRALE · 1MINPRO / TERRAIN → DEVIS</div>
      </div>

      <div className="lp-container grid gap-12 pb-16 pt-2 lg:grid-cols-[0.82fr_1.18fr] lg:items-center lg:pb-20 lg:pt-8">
        <div className="relative z-10">
          <div className="flex items-center justify-between border-b border-[#172b3d]/15 pb-3">
            <span className="lp-eyebrow">SECTION 01 · LE COMPAGNON</span>
            <span className="font-mono text-[0.62rem] font-bold tracking-[0.14em] text-[#5c6b78]">
              DOSSIER CHANTIER
            </span>
          </div>

          <h1 className="mt-6 max-w-2xl font-heading text-[2.8rem] font-extrabold leading-[0.92] tracking-[-0.055em] text-[#172b3d] sm:text-6xl lg:text-[4.25rem]">
            Le chantier dicte.
            <span className="mt-2 block text-[#2f6668]">Ton devis prend forme.</span>
          </h1>

          <div className="mt-7 grid h-28 grid-cols-[0.78fr_1.22fr] overflow-hidden rounded-xl border border-[#d4d1c8] bg-[#fffefb] shadow-[0_10px_30px_rgba(23,43,61,0.1)] lg:hidden">
            <div className="relative overflow-hidden border-r border-[#d4d1c8]">
              <Image
                src="/brand/chantier-mesure.jpg"
                alt="Relevé photo du chantier"
                fill
                sizes="36vw"
                className="object-cover object-center saturate-[0.78]"
              />
              <span className="absolute bottom-0 left-0 bg-[#172b3d] px-2 py-1 font-mono text-[0.5rem] font-bold uppercase tracking-[0.1em] text-white">
                Relevé 09:42
              </span>
            </div>
            <div className="flex min-w-0 flex-col">
              <div className="flex items-center justify-between border-b border-[#172b3d] px-2 py-1.5 font-mono text-[0.5rem] font-extrabold uppercase tracking-[0.08em]">
                <span>DEV-2026-018</span><span className="text-[#2f6668]">Prêt</span>
              </div>
              <div className="flex-1 px-2 py-2">
                <p className="truncate text-[0.67rem] font-bold">Rénovation salle d’eau</p>
                <p className="mt-1 truncate text-[0.58rem] text-[#5c6b78]">03 postes · tes propres prix</p>
              </div>
              <div className="flex items-center justify-between bg-[#b9562f] px-2 py-1.5 text-[0.58rem] font-extrabold text-white">
                <span>À RELIRE</span><span className="text-xs tabular-nums">936,00 €</span>
              </div>
            </div>
          </div>

          <p className="mt-6 max-w-xl border-l border-[#172b3d] pl-5 text-[1.05rem] leading-relaxed text-[#425466]">
            Photo, note vocale ou description : 1minpro structure les travaux avec
            <strong className="text-[#172b3d]"> tes propres prix</strong>. Tu vérifies chaque ligne.
            <strong className="text-[#172b3d]"> Rien ne part sans ton accord.</strong>
          </p>

          <div className="mt-7 flex flex-col gap-4 sm:flex-row">
            <Link href="/demo" className="lp-button-primary group text-base">
              Tester sur un vrai chantier
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <a href="#comment" className="lp-button-ghost text-base">
              Voir le mode opératoire
            </a>
          </div>

          <ul className="mt-7 grid gap-x-5 gap-y-2 sm:grid-cols-3">
            {REASSURANCE.map((item) => (
              <li key={item} className="flex items-center gap-2 py-1 text-xs font-bold text-[#425466]">
                <Check className="h-3.5 w-3.5 text-[#2f6668]" strokeWidth={3} />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative pb-7 pt-6">
          <div className="absolute left-3 top-0 font-mono text-[0.62rem] font-bold tracking-[0.15em] text-[#172b3d]">
            REPÈRE A-01
          </div>
          <div className="absolute bottom-0 right-3 font-mono text-[0.62rem] font-bold tracking-[0.15em] text-[#172b3d]">
            COTE 01 / 100
          </div>

          <div className="lp-product-shell p-2 sm:p-3">
            <div className="grid overflow-hidden rounded-[0.65rem] bg-[#fffefb] text-[#172b3d] md:grid-cols-[0.85fr_1.15fr]">
              <figure className="relative min-h-[18rem] overflow-hidden border-b border-[#d4d1c8] md:min-h-[32rem] md:border-b-0 md:border-r">
                <Image
                  src="/brand/chantier-mesure.jpg"
                  alt="Artisane mesurant précisément un mur en rénovation"
                  fill
                  priority
                  sizes="(max-width: 768px) 100vw, 32vw"
                  className="object-cover object-[55%_center] saturate-[0.78] contrast-[1.06]"
                />
                <div className="absolute inset-x-0 bottom-0 border-t border-white/40 bg-[#172b3d]/90 p-4 text-white">
                  <p className="font-mono text-[0.6rem] font-bold uppercase tracking-[0.16em] text-[#8eafb0]">
                    Relevé terrain · 09:42
                  </p>
                  <p className="mt-2 text-sm font-semibold">Mur salle d’eau · largeur 4,12 m</p>
                </div>
              </figure>

              <div className="flex min-w-0 flex-col bg-[#fffefb]">
                <div className="flex items-center justify-between border-b border-[#d4d1c8] px-4 py-3">
                  <span className="font-mono text-[0.62rem] font-extrabold uppercase tracking-[0.15em]">
                    DEV-2026-018
                  </span>
                  <span className="border border-[#2f6668] px-2 py-1 text-[0.58rem] font-bold uppercase text-[#2f6668]">
                    TVA à vérifier
                  </span>
                </div>

                <div className="border-b border-[#c2c2bb] p-4">
                  <p className="font-heading text-xl font-extrabold">Rénovation salle d’eau</p>
                  <div className="mt-3 flex items-start gap-2 bg-[#f4f1ea] p-3 text-xs leading-relaxed text-[#425466]">
                    <Mic className="mt-0.5 h-4 w-4 shrink-0 text-[#2f6668]" />
                    « Dépose, étanchéité, carrelage sol et murs… »
                  </div>
                </div>

                <div className="flex-1">
                  <div className="grid grid-cols-[1fr_auto] border-b border-[#c2c2bb] bg-[#f4f1ea] px-4 py-2 font-mono text-[0.56rem] font-extrabold uppercase tracking-[0.12em] text-[#5c6b78]">
                    <span>Désignation</span><span>Montant</span>
                  </div>
                  {[
                    ["Dépose & évacuation", "138,00 €"],
                    ["Étanchéité + ragréage", "210,00 €"],
                    ["Pose carrelage sol + murs", "492,00 €"],
                  ].map(([label, price], index) => (
                    <div key={label} className="grid grid-cols-[1fr_auto] gap-3 border-b border-[#d4d1c8] px-4 py-3 text-xs">
                      <span><b className="mr-2 font-mono text-[#2f6668]">0{index + 1}</b>{label}</span>
                      <span className="font-semibold tabular-nums">{price}</span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-[1fr_auto] items-end border-t border-[#d4d1c8] px-4 py-4">
                  <span className="font-mono text-[0.62rem] font-bold uppercase tracking-[0.12em]">Total TTC</span>
                  <span className="font-heading text-2xl font-extrabold tabular-nums">936,00 €</span>
                </div>

                <div className="flex items-center justify-center gap-2 bg-[#b9562f] px-4 py-3 text-sm font-extrabold text-white">
                  <ShieldCheck className="h-4 w-4" /> À relire par toi
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
