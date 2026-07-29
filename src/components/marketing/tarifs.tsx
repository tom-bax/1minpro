import Link from "next/link";
import { Check } from "lucide-react";
import {
  formatProAmount,
  formatProPeriod,
  FREE_DEVIS_PER_MONTH,
  FREE_MODIFS_PER_DEVIS,
} from "@/lib/billing/plan";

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
      `${FREE_DEVIS_PER_MONTH} devis IA par mois`,
      `${FREE_MODIFS_PER_DEVIS} modifications IA par devis`,
      "Photo → devis",
      "Envoi & signature en ligne",
      "PDF conforme",
      "Sans carte bancaire",
    ],
  },
  {
    nom: "Pro",
    prix: formatProAmount(),
    periode: formatProPeriod(),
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
    <section id="tarifs" className="scroll-mt-20 bg-[#ebe7de] py-20 sm:py-28">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
      <div className="grid gap-6 pb-9 text-left md:grid-cols-[0.55fr_1.45fr] md:items-end">
        <span className="lp-eyebrow">SECTION 05 · BORDEREAU</span>
        <div>
        <h2 className="mt-5 font-heading text-3xl font-bold tracking-tight text-[#172b3d] sm:text-5xl">
          Un tarif simple, rentabilisé au premier chantier
        </h2>
        <p className="mt-4 text-[#4f5b66]">
          Teste sur tes vrais chantiers. Tu passes au Pro uniquement quand l&apos;outil a fait ses preuves.
        </p>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {PLANS.map((plan) => (
          <div
            key={plan.nom}
            className={`relative overflow-hidden rounded-xl border border-[#d4d1c8] p-8 shadow-[0_12px_35px_rgba(23,43,61,0.06)] ${
              plan.featured ? "border-[#172b3d] bg-[#172b3d] text-white" : "bg-[#fffefb] text-[#172b3d]"
            }`}
          >
            {plan.featured && (
              <span className="absolute right-3 top-3 rounded-md bg-[#b9562f] px-3 py-2 font-mono text-[0.6rem] font-bold uppercase tracking-[0.12em] text-white">
                Choix chantier
              </span>
            )}
            <p className={`font-mono text-[0.6rem] font-bold uppercase tracking-[0.14em] ${plan.featured ? "text-[#8eafb0]" : "text-[#2f6668]"}`}>LOT · {plan.nom}</p>
            <h3 className={`mt-3 font-heading text-2xl font-bold ${plan.featured ? "text-white" : "text-[#172b3d]"}`}>{plan.nom}</h3>
            <p className={`mt-1 text-sm ${plan.featured ? "text-white/60" : "text-[#5c6b78]"}`}>{plan.accroche}</p>
            <p className="mt-5 flex items-baseline gap-1">
              <span className={`font-heading text-4xl font-extrabold ${plan.featured ? "text-white" : "text-[#172b3d]"}`}>{plan.prix}</span>
              <span className={`text-sm ${plan.featured ? "text-white/55" : "text-[#5c6b78]"}`}>{plan.periode}</span>
            </p>
            <ul className="mt-6 space-y-3">
              {plan.avantages.map((a) => (
                <li key={a} className={`flex items-center gap-2.5 text-sm ${plan.featured ? "text-white/78" : "text-[#34423c]"}`}>
                  <Check className={`h-4 w-4 shrink-0 ${plan.featured ? "text-[#8eafb0]" : "text-[#2f6668]"}`} />
                  {a}
                </li>
              ))}
            </ul>
            <Link
              href={plan.href}
              className={`mt-8 inline-flex w-full items-center justify-center rounded-lg border px-5 py-3 text-sm font-extrabold transition-colors ${
                plan.featured
                  ? "border-[#b9562f] bg-[#b9562f] text-white hover:bg-[#a54827]"
                  : "border-[#172b3d] bg-[#2f6668] text-white hover:bg-[#28585a]"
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
