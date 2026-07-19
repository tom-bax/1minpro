import { BadgeCheck, Camera, SlidersHorizontal } from "lucide-react";

const PROOFS = [
  {
    icon: Camera,
    title: "Tu pars du réel",
    text: "Photo, note vocale ou description du chantier : tu utilises ce que tu as déjà sous la main.",
  },
  {
    icon: SlidersHorizontal,
    title: "Tu gardes tes prix",
    text: "Ton catalogue, ta marge et tes habitudes restent la base du chiffrage proposé.",
  },
  {
    icon: BadgeCheck,
    title: "Tu gardes le dernier mot",
    text: "Chaque ligne se relit et se modifie avant l’envoi. Les totaux sont recalculés côté serveur.",
  },
];

export function Preuve() {
  return (
    <section aria-label="Ce qui rend 1minpro concret" className="border-b-2 border-[#102a43] bg-[#102a43] text-white">
      <div className="lp-container grid md:grid-cols-3">
        {PROOFS.map((proof, index) => (
          <div key={proof.title} className="flex gap-4 border-b border-white/20 px-2 py-7 md:border-b-0 md:border-r md:px-6 first:md:pl-0 last:border-0 last:md:pr-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#f47a2a] text-[#f47a2a]">
              <proof.icon className="h-4 w-4" />
            </span>
            <div>
              <p className="font-mono text-[0.58rem] font-bold tracking-[0.14em] text-[#55c2c7]">POINT 0{index + 1}</p>
              <p className="mt-1 font-heading text-base font-bold">{proof.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-white/65">{proof.text}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
