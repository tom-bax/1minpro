import { Clock, Calculator, MailWarning, Zap, Camera, BadgeEuro } from "lucide-react";

const AVANT = [
  { icon: Clock, texte: "2 heures le soir à taper des devis au lieu d'être en famille." },
  { icon: Calculator, texte: "Des calculs de TVA et de marge à refaire à chaque chantier." },
  { icon: MailWarning, texte: "Des devis oubliés, jamais relancés — et des chantiers perdus." },
];

const APRES = [
  { icon: Camera, texte: "Une photo du chantier suffit : le devis se rédige tout seul." },
  { icon: Zap, texte: "Chiffré sur tes prix, TVA et marges calculées côté serveur." },
  { icon: BadgeEuro, texte: "Envoyé, signé en ligne, relancé et facturé automatiquement." },
];

export function ProblemeSolution() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Le devis ne devrait pas te voler tes soirées
        </h2>
        <p className="mt-4 text-muted-foreground">
          1minpro remplace la corvée administrative par une minute de travail — pour que tu passes
          plus de temps sur le chantier et moins devant l&apos;écran.
        </p>
      </div>

      <div className="mt-12 grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-6">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Sans 1minpro</p>
          <ul className="mt-5 space-y-4">
            {AVANT.map((item) => (
              <li key={item.texte} className="flex gap-3">
                <item.icon className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">{item.texte}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-primary/40 bg-primary/5 p-6">
          <p className="text-xs font-bold uppercase tracking-wide text-primary">Avec 1minpro</p>
          <ul className="mt-5 space-y-4">
            {APRES.map((item) => (
              <li key={item.texte} className="flex gap-3">
                <item.icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <span className="text-sm text-foreground">{item.texte}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
