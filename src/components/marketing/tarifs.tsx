import Link from "next/link";
import { Check } from "lucide-react";

const PLANS = [
  {
    nom: "Gratuit",
    prix: "0 €",
    periode: "",
    accroche: "Pour tester en conditions réelles.",
    cta: "Commencer gratuitement",
    href: "/demo",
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
    href: "/signup",
    featured: true,
    avantages: [
      "Devis & factures illimités",
      "Facturation (acompte, solde, avoir)",
      "Relances automatiques",
      "Calibrage sur tes prix",
      "Gestion d’abonnement sécurisée",
      "Support prioritaire",
    ],
  },
];

export function Tarifs() {
  return (
    <section id="tarifs" className="scroll-mt-20 border-y border-[#cbd2d6] bg-[#dce2e4] py-20 sm:py-24">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
      <div className="mx-auto max-w-2xl text-center">
        <span className="lp-eyebrow">Tarifs lisibles</span>
        <h2 className="mt-5 font-heading text-3xl font-bold tracking-tight text-[#102a43] sm:text-5xl">
          Un tarif simple, rentabilisé au premier chantier
        </h2>
        <p className="mt-4 text-[#5c6b78]">
          Teste sur tes vrais chantiers. Tu passes au Pro uniquement quand l&apos;outil a fait ses preuves.
        </p>
      </div>

      <div className="mt-12 grid gap-6 md:grid-cols-2">
        {PLANS.map((plan) => (
          <div
            key={plan.nom}
            className={`lp-card relative rounded-2xl border p-8 ${
              plan.featured ? "border-[#102a43] bg-[#102a43] text-white" : "border-[#cbd2d6] bg-[#fbfaf7]"
            }`}
          >
            {plan.featured && (
              <span className="absolute -top-3 left-8 rounded-full bg-[#f47a2a] px-3 py-1 text-xs font-bold text-[#102a43]">
                Recommandé
              </span>
            )}
            <h3 className={`font-heading text-xl font-bold ${plan.featured ? "text-white" : "text-[#102a43]"}`}>{plan.nom}</h3>
            <p className={`mt-1 text-sm ${plan.featured ? "text-white/60" : "text-[#5c6b78]"}`}>{plan.accroche}</p>
            <p className="mt-5 flex items-baseline gap-1">
              <span className={`font-heading text-4xl font-extrabold ${plan.featured ? "text-white" : "text-[#102a43]"}`}>{plan.prix}</span>
              <span className={`text-sm ${plan.featured ? "text-white/55" : "text-[#5c6b78]"}`}>{plan.periode}</span>
            </p>
            <ul className="mt-6 space-y-3">
              {plan.avantages.map((a) => (
                <li key={a} className={`flex items-center gap-2.5 text-sm ${plan.featured ? "text-white/78" : "text-[#34423c]"}`}>
                  <Check className={`h-4 w-4 shrink-0 ${plan.featured ? "text-[#55c2c7]" : "text-[#0f6b78]"}`} />
                  {a}
                </li>
              ))}
            </ul>
            <Link
              href={plan.href}
              className={`mt-8 inline-flex w-full items-center justify-center rounded-xl px-5 py-3 text-sm font-semibold transition-colors ${
                plan.featured
                  ? "bg-[#f47a2a] text-[#102a43] hover:bg-[#ff9552]"
                  : "bg-[#0f6b78] text-white hover:bg-[#0b5d67]"
              }`}
            >
              {plan.cta}
            </Link>
          </div>
        ))}
      </div>
      </div>
    </section>
  );
}
