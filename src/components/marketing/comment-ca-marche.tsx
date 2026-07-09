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
    <section id="comment" className="scroll-mt-20 bg-card/40 py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            De la photo à la facture, en 3 étapes
          </h2>
          <p className="mt-4 text-muted-foreground">
            Le parcours complet — devis, signature, relance, facture — dans un seul outil pensé pour
            les artisans du bâtiment.
          </p>
        </div>

        <ol className="mt-12 grid gap-6 md:grid-cols-3">
          {ETAPES.map((e) => (
            <li key={e.n} className="lp-card relative rounded-2xl border border-border bg-card p-6">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">
                  {e.n}
                </span>
                <e.icon className="h-5 w-5 text-primary" />
              </div>
              <h3 className="mt-4 font-heading text-lg font-semibold text-foreground">{e.titre}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{e.texte}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
