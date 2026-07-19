import { Camera, ListChecks, Send } from "lucide-react";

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
    icon: ListChecks,
    titre: "1minpro structure",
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
    <section id="comment" className="scroll-mt-20 border-b-2 border-[#102a43] bg-[#fbfaf7] py-20 sm:py-28">
      <div className="lp-container">
        <div className="grid gap-8 border-b-2 border-[#102a43] pb-10 lg:grid-cols-[0.7fr_1.3fr] lg:items-end">
          <div>
            <span className="lp-eyebrow">SECTION 02 · MODE OPÉRATOIRE</span>
            <p className="mt-5 font-mono text-[0.62rem] font-bold uppercase tracking-[0.14em] text-[#5c6b78]">PLAN D’EXÉCUTION / 3 PHASES</p>
          </div>
          <h2 className="font-heading text-3xl font-bold tracking-tight text-[#102a43] sm:text-5xl">
            Du chantier au devis, sans repasser par le bureau
          </h2>
        </div>

        <ol className="grid md:grid-cols-3">
          {ETAPES.map((e, index) => (
            <li key={e.n} className="relative border-b border-[#102a43] px-1 py-9 md:border-b-0 md:border-r md:px-8 first:md:pl-0 last:border-r-0 last:md:pr-0">
              <div className="flex items-start justify-between gap-3">
                <span className="font-heading text-6xl font-extrabold leading-none text-[#102a43]/15">0{e.n}</span>
                <span className="grid h-10 w-10 place-items-center border border-[#102a43] text-[#0f6b78]">
                  <e.icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-6 font-mono text-[0.58rem] font-bold uppercase tracking-[0.15em] text-[#f47a2a]">PHASE 0{index + 1}</p>
              <h3 className="mt-2 font-heading text-xl font-bold text-[#102a43]">{e.titre}</h3>
              <p className="mt-3 text-sm leading-6 text-[#5c6b78]">{e.texte}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
