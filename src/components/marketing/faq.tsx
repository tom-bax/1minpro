import { ChevronDown } from "lucide-react";

export const FAQ_ITEMS = [
  {
    q: "Comment l'IA génère-t-elle un devis à partir d'une photo ?",
    r: "Tu prends une photo du chantier ; l’IA repère les travaux visibles et prépare les postes à chiffrer. Elle ne devine pas une mesure absente : tu confirmes les quantités, puis tes prix remplacent les estimations avant l’envoi.",
  },
  {
    q: "Que couvre la conformité aujourd’hui ?",
    r: "1minpro gère les mentions du document, les taux de TVA (5,5 / 10 / 20 %), l’assurance, la médiation et la numérotation séquentielle des factures. La facture électronique structurée via une plateforme agréée est un flux distinct : l’obligation d’émission s’applique aux TPE et micro-entreprises à compter du 1er septembre 2027. 1minpro ne la présente pas comme livrée tant que ce flux n’est pas intégré et vérifié.",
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
    <section id="faq" className="mx-auto max-w-4xl scroll-mt-20 px-4 py-20 sm:px-6 sm:py-28">
      <div className="grid gap-6 pb-9 sm:grid-cols-[0.55fr_1.45fr] sm:items-end">
        <span className="lp-eyebrow">SECTION 06 · NOTES</span>
        <h2 className="mt-5 font-heading text-3xl font-bold tracking-tight text-[#172b3d] sm:text-5xl">
          Les réponses, sans petite ligne cachée.
        </h2>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#d4d1c8] bg-[#fffefb] shadow-[0_12px_35px_rgba(23,43,61,0.05)]">
        {FAQ_ITEMS.map((item, index) => (
          // Le padding appartient au <summary>, jamais au <details> : c'est le
          // <summary> qui est cliquable. Sur <details>, il créait une bande morte
          // de 20 px au-dessus et en dessous de chaque question — au doigt, on
          // visait la ligne visible et il ne se passait rien.
          <details
            key={item.q}
            className="group border-b border-[#d4d1c8] last:border-b-0 [&_summary::-webkit-details-marker]:hidden"
          >
            <summary className="flex cursor-pointer items-center justify-between gap-4 px-5 py-5 text-sm font-bold text-[#172b3d]">
              <span><b className="mr-3 font-mono text-[0.65rem] text-[#2f6668]">N.{String(index + 1).padStart(2, "0")}</b>{item.q}</span>
              <ChevronDown className="h-4 w-4 shrink-0 text-[#2f6668] transition-transform group-open:rotate-180" />
            </summary>
            <p className="mx-5 mb-5 border-l-2 border-[#b9562f] pl-5 text-sm leading-6 text-[#5c6b78]">{item.r}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
