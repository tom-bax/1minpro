import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, Mic, Send } from "lucide-react";

const REASSURANCE = ["3 devis gratuits", "Sans carte bancaire", "9 métiers du BTP"];

export function Hero() {
  return (
    <section
      data-visual-language="chantier-technique"
      className="relative overflow-hidden border-b-2 border-[#102a43] bg-[#eeeae2]"
    >
      <div className="lp-container py-6 sm:py-8">
        <div className="lp-dimension-line">COTE GÉNÉRALE · 1MINPRO / TERRAIN → DEVIS</div>
      </div>

      <div className="lp-container grid gap-14 pb-16 pt-6 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:pb-24 lg:pt-12">
        <div className="relative z-10">
          <div className="flex items-center justify-between border-y border-[#102a43]/25 py-3">
            <span className="lp-eyebrow">SECTION 01 · LE COMPAGNON</span>
            <span className="font-mono text-[0.62rem] font-bold tracking-[0.14em] text-[#5c6b78]">
              DOSSIER CHANTIER
            </span>
          </div>

          <h1 className="mt-8 max-w-2xl font-heading text-[3rem] font-extrabold leading-[0.92] tracking-[-0.055em] text-[#102a43] sm:text-6xl lg:text-[4.65rem]">
            Une visite terrain.
            <span className="mt-2 block text-[#0f6b78]">Un devis prêt.</span>
          </h1>

          <div className="mt-7 grid h-28 grid-cols-[0.78fr_1.22fr] border-2 border-[#102a43] bg-[#fbfaf7] shadow-[5px_5px_0_rgba(15,107,120,0.2)] lg:hidden">
            <div className="relative overflow-hidden border-r-2 border-[#102a43]">
              <Image
                src="/brand/chantier-mesure.jpg"
                alt="Relevé photo du chantier"
                fill
                sizes="36vw"
                className="object-cover object-center saturate-[0.78]"
              />
              <span className="absolute bottom-0 left-0 bg-[#102a43] px-2 py-1 font-mono text-[0.5rem] font-bold uppercase tracking-[0.1em] text-white">
                Relevé 09:42
              </span>
            </div>
            <div className="flex min-w-0 flex-col">
              <div className="flex items-center justify-between border-b border-[#102a43] px-2 py-1.5 font-mono text-[0.5rem] font-extrabold uppercase tracking-[0.08em]">
                <span>DEV-2026-018</span><span className="text-[#0f6b78]">Prêt</span>
              </div>
              <div className="flex-1 px-2 py-2">
                <p className="truncate text-[0.67rem] font-bold">Rénovation salle d’eau</p>
                <p className="mt-1 truncate text-[0.58rem] text-[#5c6b78]">03 postes calculés avec tes prix</p>
              </div>
              <div className="flex items-center justify-between bg-[#f47a2a] px-2 py-1.5 text-[0.58rem] font-extrabold">
                <span>TOTAL TTC</span><span className="text-xs tabular-nums">936,00 €</span>
              </div>
            </div>
          </div>

          <p className="mt-7 max-w-xl border-l border-[#102a43] pl-5 text-lg leading-relaxed text-[#425466]">
            Tu photographies ou dictes les travaux sur place. 1minpro structure le devis,
            applique <strong className="text-[#102a43]">tes prix</strong> et te laisse le dernier mot avant l’envoi.
          </p>

          <div className="mt-9 flex flex-col gap-4 sm:flex-row">
            <Link href="/demo" className="lp-button-primary group text-base">
              Tester sur un vrai chantier
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <a href="#comment" className="lp-button-ghost text-base">
              Voir le mode opératoire
            </a>
          </div>

          <ul className="mt-8 grid border-y border-[#102a43]/25 sm:grid-cols-3">
            {REASSURANCE.map((item) => (
              <li key={item} className="flex items-center gap-2 border-[#102a43]/25 py-3 text-xs font-bold text-[#425466] sm:border-r sm:px-3 first:sm:pl-0 last:sm:border-r-0">
                <Check className="h-3.5 w-3.5 text-[#0f6b78]" strokeWidth={3} />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative pb-7 pt-6">
          <div className="absolute left-3 top-0 font-mono text-[0.62rem] font-bold tracking-[0.15em] text-[#102a43]">
            REPÈRE A-01
          </div>
          <div className="absolute bottom-0 right-3 font-mono text-[0.62rem] font-bold tracking-[0.15em] text-[#102a43]">
            COTE 01 / 100
          </div>

          <div className="lp-product-shell p-2 sm:p-3">
            <div className="grid bg-[#fbfaf7] text-[#102a43] md:grid-cols-[0.85fr_1.15fr]">
              <figure className="relative min-h-[18rem] overflow-hidden border-b-2 border-[#102a43] md:min-h-[32rem] md:border-b-0 md:border-r-2">
                <Image
                  src="/brand/chantier-mesure.jpg"
                  alt="Artisane mesurant précisément un mur en rénovation"
                  fill
                  priority
                  sizes="(max-width: 768px) 100vw, 32vw"
                  className="object-cover object-[55%_center] saturate-[0.78] contrast-[1.06]"
                />
                <div className="absolute inset-x-0 bottom-0 border-t border-white/40 bg-[#102a43]/90 p-4 text-white">
                  <p className="font-mono text-[0.6rem] font-bold uppercase tracking-[0.16em] text-[#55c2c7]">
                    Relevé terrain · 09:42
                  </p>
                  <p className="mt-2 text-sm font-semibold">Mur salle d’eau · largeur 4,12 m</p>
                </div>
              </figure>

              <div className="flex min-w-0 flex-col bg-[#fbfaf7]">
                <div className="flex items-center justify-between border-b-2 border-[#102a43] px-4 py-3">
                  <span className="font-mono text-[0.62rem] font-extrabold uppercase tracking-[0.15em]">
                    DEV-2026-018
                  </span>
                  <span className="border border-[#0f6b78] px-2 py-1 text-[0.58rem] font-bold uppercase text-[#0f6b78]">
                    TVA à vérifier
                  </span>
                </div>

                <div className="border-b border-[#b8c0c4] p-4">
                  <p className="font-heading text-xl font-extrabold">Rénovation salle d’eau</p>
                  <div className="mt-3 flex items-start gap-2 bg-[#e8e4dc] p-3 text-xs leading-relaxed text-[#425466]">
                    <Mic className="mt-0.5 h-4 w-4 shrink-0 text-[#0f6b78]" />
                    « Dépose, étanchéité, carrelage sol et murs… »
                  </div>
                </div>

                <div className="flex-1">
                  <div className="grid grid-cols-[1fr_auto] border-b border-[#b8c0c4] bg-[#e8e4dc] px-4 py-2 font-mono text-[0.56rem] font-extrabold uppercase tracking-[0.12em] text-[#5c6b78]">
                    <span>Désignation</span><span>Montant</span>
                  </div>
                  {[
                    ["Dépose & évacuation", "138,00 €"],
                    ["Étanchéité + ragréage", "210,00 €"],
                    ["Pose carrelage sol + murs", "492,00 €"],
                  ].map(([label, price], index) => (
                    <div key={label} className="grid grid-cols-[1fr_auto] gap-3 border-b border-[#cbd2d6] px-4 py-3 text-xs">
                      <span><b className="mr-2 font-mono text-[#0f6b78]">0{index + 1}</b>{label}</span>
                      <span className="font-semibold tabular-nums">{price}</span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-[1fr_auto] items-end border-t-2 border-[#102a43] px-4 py-4">
                  <span className="font-mono text-[0.62rem] font-bold uppercase tracking-[0.12em]">Total TTC</span>
                  <span className="font-heading text-2xl font-extrabold tabular-nums">936,00 €</span>
                </div>

                <div className="flex items-center justify-center gap-2 bg-[#f47a2a] px-4 py-3 text-sm font-extrabold">
                  <Send className="h-4 w-4" /> Prêt à envoyer
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
