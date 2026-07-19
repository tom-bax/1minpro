import Link from "next/link";
import { ArrowRight, Camera, Check, Mic, Send, Sparkles } from "lucide-react";

const REASSURANCE = ["3 devis gratuits", "Sans carte bancaire", "9 métiers du BTP"];

export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-[#cbd2d6]">
      <div className="lp-container grid gap-12 pb-16 pt-10 sm:pt-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:pb-24 lg:pt-20">
        <div className="relative z-10">
          <span className="lp-eyebrow">Pensé pour le terrain</span>

          <h1 className="mt-6 max-w-2xl font-heading text-[2.8rem] font-extrabold leading-[0.98] tracking-[-0.045em] text-[#102a43] sm:text-6xl lg:text-[4.35rem]">
            Une photo. Tes prix. <span className="text-[#0f6b78]">Le devis est prêt.</span>
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-relaxed text-[#5c6b78] sm:text-xl">
            Sur le chantier, photographie ou dicte les travaux. 1minpro transforme ça en devis
            détaillé, applique tes tarifs et propose la TVA à vérifier, puis prépare l&apos;envoi au client.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/demo" className="lp-button-primary group text-base">
              Tester avec mon chantier
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <a href="#comment" className="lp-button-ghost text-base">
              Voir le parcours en 3 gestes
            </a>
          </div>

          <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-[#5c6b78]">
            {REASSURANCE.map((item) => (
              <li key={item} className="flex items-center gap-1.5">
                <Check className="h-4 w-4 text-[#0f6b78]" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-[41rem] lg:mx-0">
          <div className="absolute -left-5 -top-5 hidden rotate-[-5deg] rounded-xl border border-[#df661f] bg-[#f47a2a] px-4 py-2 font-heading text-sm font-bold text-[#102a43] shadow-lg sm:block">
            Depuis le chantier, sur ton téléphone
          </div>

          <div className="lp-product-shell p-3 sm:p-4">
            <div className="flex items-center justify-between px-2 pb-3 pt-1 text-xs text-white/65">
              <span className="font-semibold uppercase tracking-[0.18em]">Nouveau devis</span>
              <span className="rounded-full bg-white/10 px-2.5 py-1">Brouillon · 48 s</span>
            </div>

            <div className="grid overflow-hidden rounded-[1.1rem] bg-[#fbfaf7] text-[#102a43] md:grid-cols-[0.88fr_1.12fr]">
              <div className="border-b border-[#cbd2d6] bg-[#dce2e4] p-4 md:border-b-0 md:border-r">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#5c6b78]">
                  Ce que tu donnes à l&apos;IA
                </p>

                <div className="mt-4 grid grid-cols-[5.25rem_1fr] gap-3">
                  <div className="relative flex h-24 items-end overflow-hidden rounded-xl bg-[linear-gradient(145deg,#cbd2d6,#7890a1)] p-2">
                    <div className="absolute inset-x-3 top-3 h-10 border-4 border-white/55 bg-[#607d8b]" />
                    <span className="relative rounded-md bg-[#102a43]/80 px-2 py-1 text-[10px] font-semibold text-white">
                      Photo 1/2
                    </span>
                  </div>
                  <div className="rounded-xl border border-[#cbd2d6] bg-[#fbfaf7] p-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#0f6b78]">
                      <Mic className="h-3.5 w-3.5" /> Note vocale · 12 s
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#5c6b78]">
                      « Dépose l&apos;ancien carrelage, douche italienne et meuble vasque… »
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#102a43] px-3 py-2.5 text-xs font-semibold text-white">
                  <Sparkles className="h-4 w-4 text-[#55c2c7]" />
                  Analyse avec tes tarifs
                </div>
              </div>

              <div className="p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3 border-b border-[#cbd2d6] pb-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#7a847f]">
                      Devis DEV-2026-018
                    </p>
                    <p className="mt-1 font-heading text-lg font-bold">Rénovation salle de bain</p>
                  </div>
                  <span className="rounded-full bg-[#dcefeb] px-2 py-1 text-[10px] font-bold text-[#0f6b78]">
                    TVA vérifiée
                  </span>
                </div>

                <div className="space-y-2.5 py-4 text-xs sm:text-sm">
                  {[
                    ["Dépose & évacuation", "138,00 €"],
                    ["Étanchéité + ragréage", "210,00 €"],
                    ["Pose carrelage sol + murs", "492,00 €"],
                  ].map(([label, price]) => (
                    <div key={label} className="flex items-center justify-between gap-3">
                      <span className="text-[#5c6b78]">{label}</span>
                      <span className="font-semibold tabular-nums">{price}</span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between border-t border-dashed border-[#cbd2d6] pt-3">
                  <span className="font-heading text-sm font-bold">Total TTC</span>
                  <span className="font-heading text-xl font-extrabold tabular-nums">936,00 €</span>
                </div>

                <div className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-[#f47a2a] px-4 py-3 text-sm font-bold text-[#102a43]">
                  <Send className="h-4 w-4" /> Prêt à envoyer
                </div>
              </div>
            </div>
          </div>

          <div className="absolute -bottom-4 right-5 flex items-center gap-2 rounded-xl border border-[#cbd2d6] bg-[#fbfaf7] px-3 py-2 text-xs font-semibold text-[#334e68] shadow-lg sm:right-8">
            <Camera className="h-4 w-4 text-[#0f6b78]" /> Photo → devis réel
          </div>
        </div>
      </div>
    </section>
  );
}
