import { Camera, Sparkles, ReceiptText, PenTool, CreditCard, TrendingUp } from "lucide-react";

const FEATURES = [
  {
    icon: Camera,
    titre: "Photo → devis",
    texte:
      "La vision de l'IA analyse ta photo de chantier, estime les surfaces et rédige le devis. Personne d'autre ne le fait aussi simplement.",
    highlight: true,
  },
  {
    icon: Sparkles,
    titre: "Devis IA en 1 minute",
    texte: "Décris, l'IA structure : postes, quantités, unités, prix. Tu valides, c'est prêt.",
  },
  {
    icon: TrendingUp,
    titre: "Calibré sur TES prix",
    texte:
      "L'IA apprend ton catalogue et tes tarifs réels — pas un barème générique moyen.",
  },
  {
    icon: ReceiptText,
    titre: "Facturation conforme",
    texte:
      "Acompte, solde, avoir, numérotation légale continue, multi-TVA. Prêt pour la facture électronique 2026.",
  },
  {
    icon: PenTool,
    titre: "Signature & relances",
    texte:
      "Le client signe en ligne (« Bon pour accord »). Les devis sans réponse sont relancés automatiquement.",
  },
  {
    icon: CreditCard,
    titre: "Paiement & abonnement",
    texte: "Encaisse plus vite, gère ton plan et ton quota — le tout intégré à Stripe.",
  },
];

export function Fonctionnalites() {
  return (
    <section id="fonctionnalites" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Tout ce qu&apos;il faut pour chiffrer et te faire payer
        </h2>
        <p className="mt-4 text-muted-foreground">
          Un outil conçu pour les artisans du bâtiment — pas pour les comptables.
        </p>
      </div>

      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <article
            key={f.titre}
            className={`rounded-2xl border p-6 transition-colors ${
              f.highlight
                ? "border-primary/50 bg-primary/5 sm:col-span-2 lg:col-span-1 lg:row-span-1"
                : "border-border bg-card hover:border-primary/40"
            }`}
          >
            <span
              className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${
                f.highlight ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"
              }`}
            >
              <f.icon className="h-5 w-5" />
            </span>
            <h3 className="mt-4 font-heading text-lg font-semibold text-foreground">{f.titre}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.texte}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
