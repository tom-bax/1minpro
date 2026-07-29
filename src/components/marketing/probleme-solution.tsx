import { Clock, Calculator, MailWarning, Zap, Camera, BadgeEuro } from "lucide-react";

const AVANT = [
  { icon: Clock, texte: "Reprendre tes notes le soir, quand le chantier est déjà loin." },
  { icon: Calculator, texte: "Retrouver les prix, les marges et le bon taux de TVA." },
  { icon: MailWarning, texte: "Envoyer trop tard et laisser le client partir ailleurs." },
];

const APRES = [
  { icon: Camera, texte: "Tu captures les travaux pendant qu'ils sont encore devant toi." },
  { icon: Zap, texte: "1minpro prépare les postes avec tes prix et recalcule les totaux." },
  { icon: BadgeEuro, texte: "Tu relis, ajustes et envoies un document propre avant de repartir." },
];

export function ProblemeSolution() {
  return (
    <section className="lp-container py-20 sm:py-28">
      <div className="grid gap-10 pb-10 lg:grid-cols-[0.7fr_1.3fr] lg:items-end">
        <div>
          <span className="lp-eyebrow">SECTION 03 · CONSTAT TERRAIN</span>
          <h2 className="mt-5 font-heading text-3xl font-bold tracking-tight text-[#172b3d] sm:text-5xl">
            Le devis du soir commence sur le chantier.
          </h2>
        </div>
        <p className="max-w-2xl text-lg leading-relaxed text-[#5f6b65]">
          1minpro récupère les bonnes informations au bon moment. Moins de mémoire à solliciter,
          moins de double saisie, et une réponse plus rapide pour ton client.
        </p>
      </div>

      <div className="grid overflow-hidden rounded-xl border border-[#d4d1c8] bg-[#fffefb] shadow-[0_14px_40px_rgba(23,43,61,0.07)] md:grid-cols-2">
        <div className="bg-[#ebe7de] p-6 md:border-r md:border-[#d4d1c8] sm:p-8">
          <p className="font-mono text-[0.62rem] font-bold uppercase tracking-[0.16em] text-[#5a6560]">ZONE A · LE SOIR AU BUREAU</p>
          <ul className="mt-6 space-y-5">
            {AVANT.map((item) => (
              <li key={item.texte} className="flex gap-3">
                <item.icon className="mt-0.5 h-5 w-5 shrink-0 text-[#636d68]" />
                <span className="text-sm leading-relaxed text-[#59655f]">{item.texte}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-[#172b3d] p-6 text-white sm:p-8">
          <p className="font-mono text-[0.62rem] font-bold uppercase tracking-[0.16em] text-[#8eafb0]">ZONE B · SUR LE CHANTIER</p>
          <ul className="mt-6 space-y-5">
            {APRES.map((item) => (
              <li key={item.texte} className="flex gap-3">
                <item.icon className="mt-0.5 h-5 w-5 shrink-0 text-[#8eafb0]" />
                <span className="text-sm leading-relaxed text-white/75">{item.texte}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
