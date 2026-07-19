import { Camera, Wand2, Send } from "lucide-react";

const ETAPES = [
  {
    n: "1",
    icon: Camera,
    titre: "Photographie ou décris",
    texte:
      "Prends une photo du chantier — ou tape deux mots. Pas de formulaire interminable, pas de jargon.",
  },
  {
    n: "2",
    icon: Wand2,
    titre: "L'IA génère le devis",
    texte:
      "Postes, quantités, prix, TVA légale : un devis complet et conforme, calibré sur tes tarifs, en moins d'une minute.",
  },
  {
    n: "3",
    icon: Send,
    titre: "Envoie, signe, facture",
    texte:
      "Le client reçoit un lien, signe en ligne. Relance automatique, puis facture d'acompte et de solde en un clic.",
  },
];

export function CommentCaMarche() {
  return (
    <section id="comment" className="scroll-mt-20 border-y border-[#cbd2d6] bg-[#fbfaf7] py-20 sm:py-24">
      <div className="lp-container">
        <div className="mx-auto max-w-2xl text-center">
          <span className="lp-eyebrow">Trois gestes</span>
          <h2 className="mt-5 font-heading text-3xl font-bold tracking-tight text-[#102a43] sm:text-5xl">
            Du chantier au devis, sans repasser par le bureau
          </h2>
          <p className="mt-4 text-[#5c6b78]">
            Le parcours suit ta façon de travailler : constater, expliquer, valider.
          </p>
        </div>

        <ol className="relative mt-14 grid gap-5 md:grid-cols-3">
          {ETAPES.map((e) => (
            <li key={e.n} className="lp-card relative rounded-[1.35rem] border border-[#cbd2d6] bg-[#f3f2ee] p-6 sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#f47a2a] text-lg font-extrabold text-[#102a43]">
                  {e.n}
                </span>
                <e.icon className="h-5 w-5 text-[#0f6b78]" />
              </div>
              <h3 className="mt-5 font-heading text-lg font-bold text-[#102a43]">{e.titre}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#65716b]">{e.texte}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
