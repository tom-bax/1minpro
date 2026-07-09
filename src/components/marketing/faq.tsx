import { ChevronDown } from "lucide-react";

export const FAQ_ITEMS = [
  {
    q: "Comment l'IA génère-t-elle un devis à partir d'une photo ?",
    r: "Tu prends une photo de ton chantier ; la vision de l'IA identifie les travaux visibles, estime les surfaces et rédige les postes du devis avec des prix calibrés sur ton catalogue. Tu valides et ajustes en un coup d'œil.",
  },
  {
    q: "Les devis et factures sont-ils conformes à la loi française ?",
    r: "Oui. Les mentions obligatoires, les taux de TVA (5,5 / 10 / 20 %), l'assurance décennale et la médiation sont pris en charge. La numérotation des factures est séquentielle et continue, et l'outil est prêt pour la facture électronique 2026.",
  },
  {
    q: "L'IA calcule-t-elle les montants ?",
    r: "Non. L'IA propose les postes et quantités, mais tous les montants (HT, TVA, TTC) sont recalculés côté serveur à partir de règles fiables — jamais laissés à l'IA.",
  },
  {
    q: "Puis-je facturer un acompte puis le solde ?",
    r: "Oui. Depuis un devis accepté, tu émets une facture d'acompte (au pourcentage de ton choix) puis une facture de solde qui déduit automatiquement les acomptes déjà réglés. Les avoirs sont gérés pour toute correction.",
  },
  {
    q: "Est-ce vraiment gratuit pour commencer ?",
    r: "Oui, l'essai est gratuit et sans carte bancaire : tu génères tes premiers devis pour juger sur pièce. Tu passes au plan Pro seulement quand tu es convaincu, sans engagement.",
  },
  {
    q: "Pour quels métiers du bâtiment ?",
    r: "Le moteur est calibré en priorité pour le plaquiste, et s'adapte aux autres corps d'état (carreleur, peintre, plombier, électricien…). Il apprend tes prix au fil des devis.",
  },
];

export function FAQ() {
  return (
    <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Questions fréquentes
        </h2>
      </div>

      <div className="mt-10 space-y-3">
        {FAQ_ITEMS.map((item) => (
          <details
            key={item.q}
            className="group rounded-xl border border-border bg-card px-5 py-4 [&_summary::-webkit-details-marker]:hidden"
          >
            <summary className="flex cursor-pointer items-center justify-between gap-4 text-sm font-semibold text-foreground">
              {item.q}
              <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.r}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
