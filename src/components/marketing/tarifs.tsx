import Link from "next/link";
import { Check } from "lucide-react";

const PLANS = [
  {
    nom: "Gratuit",
    prix: "0 €",
    periode: "",
    accroche: "Pour tester en conditions réelles.",
    cta: "Commencer gratuitement",
    featured: false,
    avantages: [
      "3 devis IA par mois",
      "2 modifications IA par devis",
      "Photo → devis",
      "Envoi & signature en ligne",
      "PDF conforme",
      "Sans carte bancaire",
    ],
  },
  {
    nom: "Pro",
    prix: "29 €",
    periode: "/ mois HT",
    accroche: "Pour l'artisan qui tourne.",
    cta: "Passer au Pro",
    featured: true,
    avantages: [
      "Devis & factures illimités",
      "Facturation (acompte, solde, avoir)",
      "Relances automatiques",
      "Calibrage sur tes prix",
      "Paiement en ligne (Stripe)",
      "Support prioritaire",
    ],
  },
];

export function Tarifs() {
  return (
    <section id="tarifs" className="mx-auto max-w-5xl scroll-mt-20 px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Un tarif simple, rentabilisé au premier chantier
        </h2>
        <p className="mt-4 text-muted-foreground">
          Commence gratuitement. Passe au Pro quand tu es convaincu — sans engagement.
        </p>
      </div>

      <div className="mt-12 grid gap-6 md:grid-cols-2">
        {PLANS.map((plan) => (
          <div
            key={plan.nom}
            className={`lp-card relative rounded-2xl border p-8 ${
              plan.featured ? "border-primary bg-primary/5" : "border-border bg-card"
            }`}
          >
            {plan.featured && (
              <span className="absolute -top-3 left-8 rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">
                Recommandé
              </span>
            )}
            <h3 className="font-heading text-xl font-bold text-foreground">{plan.nom}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{plan.accroche}</p>
            <p className="mt-5 flex items-baseline gap-1">
              <span className="font-heading text-4xl font-extrabold text-foreground">{plan.prix}</span>
              <span className="text-sm text-muted-foreground">{plan.periode}</span>
            </p>
            <ul className="mt-6 space-y-3">
              {plan.avantages.map((a) => (
                <li key={a} className="flex items-center gap-2.5 text-sm text-foreground">
                  <Check className="h-4 w-4 shrink-0 text-primary" />
                  {a}
                </li>
              ))}
            </ul>
            <Link
              href="/signup"
              className={`mt-8 inline-flex w-full items-center justify-center rounded-xl px-5 py-3 text-sm font-semibold transition-colors ${
                plan.featured
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "border border-border text-foreground hover:bg-secondary"
              }`}
            >
              {plan.cta}
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
