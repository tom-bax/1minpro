import { Camera, Sparkles, ReceiptText, PenTool, CreditCard, TrendingUp } from "lucide-react";

const FEATURES = [
  {
    icon: Camera,
    titre: "Photo → devis",
    texte:
      "Ajoute jusqu’à trois photos : l’IA identifie les travaux visibles et prépare les postes à chiffrer.",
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
      "Ton catalogue et tes tarifs réels passent avant les estimations génériques.",
  },
  {
    icon: ReceiptText,
    titre: "Conformité sans raccourci",
    texte:
      "Acompte, solde, avoir, numérotation séquentielle et multi-TVA. Chaque évolution réglementaire est annoncée seulement après intégration et vérification.",
  },
  {
    icon: PenTool,
    titre: "Signature & relances",
    texte:
      "Le client signe en ligne (« Bon pour accord »). Les devis sans réponse sont relancés automatiquement.",
  },
  {
    icon: CreditCard,
    titre: "Abonnement maîtrisé",
    texte: "Gère ton plan, ton quota et ta résiliation depuis un portail Stripe sécurisé, sans engagement caché.",
  },
];

export function Fonctionnalites() {
  return (
    <section id="fonctionnalites" className="scroll-mt-20 border-y-2 border-[#102a43] bg-[#fbfaf7] py-20 sm:py-28">
      <div className="lp-container">
      <div className="grid gap-8 border-b-2 border-[#102a43] pb-10 lg:grid-cols-[0.75fr_1.25fr] lg:items-end">
        <div>
          <span className="lp-eyebrow">SECTION 04 · BOÎTE À OUTILS</span>
          <h2 className="mt-5 font-heading text-3xl font-bold tracking-tight text-[#102a43] sm:text-5xl">
            Assez complet pour gérer. Assez simple pour rester sur le terrain.
          </h2>
        </div>
        <p className="max-w-2xl text-lg leading-relaxed text-[#5c6b78]">
          Le produit se concentre sur le chemin le plus court entre la visite du chantier et un devis
          accepté, puis une facture propre.
        </p>
      </div>

      <div className="grid border-x-2 border-b-2 border-[#102a43] sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f, index) => (
          <article
            key={f.titre}
            className={`relative min-h-64 border-b border-r border-[#102a43] p-6 last:border-b-0 sm:[&:nth-last-child(-n+2)]:border-b-0 lg:[&:nth-child(3n)]:border-r-0 lg:[&:nth-last-child(-n+3)]:border-b-0 ${index === 0 ? "bg-[#dcefeb]" : "bg-[#fbfaf7]"}`}
          >
            <span className="absolute right-4 top-4 font-mono text-[0.58rem] font-bold tracking-[0.14em] text-[#5c6b78]">OUTIL 0{index + 1}</span>
            <span
              className={`inline-flex h-10 w-10 items-center justify-center border ${
                index === 0 ? "border-[#0f6b78] bg-[#0f6b78] text-white" : "border-[#102a43] text-[#0f6b78]"
              }`}
            >
              <f.icon className="h-5 w-5" />
            </span>
            <h3 className="mt-10 font-heading text-xl font-bold text-[#102a43]">{f.titre}</h3>
            <p className="mt-3 text-sm leading-6 text-[#5c6b78]">{f.texte}</p>
          </article>
        ))}
      </div>
      </div>
    </section>
  );
}
