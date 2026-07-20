import { BadgeCheck, Camera, HardHat, SlidersHorizontal } from "lucide-react";

const PROOFS = [
  {
    icon: HardHat,
    title: "Pensé pour l’artisan seul",
    text: "Pas d’ERP à déployer : tu peux juger le résultat sur un vrai chantier, sans compte.",
  },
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
    <section aria-label="Ce qui rend 1minpro concret" className="bg-[#172b3d] py-5 text-white">
      <div className="lp-container grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {PROOFS.map((proof, index) => (
          <div key={proof.title} className="flex gap-4 rounded-lg bg-white/[0.045] px-4 py-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#b9562f]/70 text-[#d88463]">
              <proof.icon className="h-4 w-4" />
            </span>
            <div>
              <p className="font-mono text-[0.58rem] font-bold tracking-[0.14em] text-[#8eafb0]">POINT 0{index + 1}</p>
              <p className="mt-1 font-heading text-base font-bold">{proof.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-white/65">{proof.text}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
