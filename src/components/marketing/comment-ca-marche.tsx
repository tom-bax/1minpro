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
      "Postes, quantités à confirmer et tes propres prix : 1minpro prépare un brouillon clair, sans décider à ta place.",
  },
  {
    n: "3",
    icon: Send,
    titre: "Envoie, signe, facture",
    texte:
      "Après ta validation, le client reçoit un lien et signe en ligne. Tu peux ensuite créer l’acompte et le solde.",
  },
];

export function CommentCaMarche() {
  return (
    <section id="comment" className="scroll-mt-20 bg-[#fffefb] py-20 sm:py-28">
      <div className="lp-container">
        <div className="grid gap-8 pb-10 lg:grid-cols-[0.7fr_1.3fr] lg:items-end">
          <div>
            <span className="lp-eyebrow">SECTION 02 · MODE OPÉRATOIRE</span>
            <p className="mt-5 font-mono text-[0.62rem] font-bold uppercase tracking-[0.14em] text-[#5c6b78]">PLAN D’EXÉCUTION / 3 PHASES</p>
          </div>
          <h2 className="font-heading text-3xl font-bold tracking-tight text-[#172b3d] sm:text-5xl">
            Du chantier au devis, sans repasser par le bureau
          </h2>
        </div>

        <ol className="grid gap-5 md:grid-cols-3">
          {ETAPES.map((e, index) => (
            <li key={e.n} className="relative rounded-xl bg-[#f7f5ef] p-6 sm:p-7">
              <div className="flex items-start justify-between gap-3">
                {/* Chiffre fantôme purement décoratif : il répète le « PHASE 0N »
                    juste en dessous. Sans `aria-hidden`, un lecteur d'écran
                    annonce le numéro deux fois — et son opacité de 15 % le rend
                    de toute façon illisible pour qui a besoin de contraste. */}
                <span aria-hidden="true" className="font-heading text-6xl font-extrabold leading-none text-[#172b3d]/15">0{e.n}</span>
                <span className="grid h-10 w-10 place-items-center rounded-md border border-[#d4d1c8] bg-[#fffefb] text-[#2f6668]">
                  <e.icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-6 font-mono text-[0.58rem] font-bold uppercase tracking-[0.15em] text-[#a54827]">PHASE 0{index + 1}</p>
              <h3 className="mt-2 font-heading text-xl font-bold text-[#172b3d]">{e.titre}</h3>
              <p className="mt-3 text-sm leading-6 text-[#5c6b78]">{e.texte}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
