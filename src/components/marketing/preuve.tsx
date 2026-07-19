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
    <section aria-label="Ce qui rend 1minpro concret" className="border-b border-[#cbd2d6] bg-[#102a43] text-white">
      <div className="lp-container grid gap-px bg-white/10 md:grid-cols-3">
        {PROOFS.map((proof) => (
          <div key={proof.title} className="flex gap-4 bg-[#102a43] px-5 py-7 sm:px-7">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f47a2a] text-[#102a43]">
              <proof.icon className="h-5 w-5" />
            </span>
            <div>
              <p className="font-heading text-base font-bold">{proof.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-white/65">{proof.text}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
