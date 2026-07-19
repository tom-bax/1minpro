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
    <section id="fonctionnalites" className="lp-container scroll-mt-20 py-20 sm:py-24">
      <div className="grid gap-8 lg:grid-cols-[0.75fr_1.25fr] lg:items-end">
        <div>
          <span className="lp-eyebrow">La boîte à outils</span>
          <h2 className="mt-5 font-heading text-3xl font-bold tracking-tight text-[#102a43] sm:text-5xl">
            Assez complet pour gérer. Assez simple pour rester sur le terrain.
          </h2>
        </div>
        <p className="max-w-2xl text-lg leading-relaxed text-[#5c6b78]">
          Le produit se concentre sur le chemin le plus court entre la visite du chantier et un devis
          accepté, puis une facture propre.
        </p>
      </div>

      <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f, index) => (
          <article
            key={f.titre}
            className={`lp-card rounded-[1.3rem] border p-6 ${
              index === 0
                ? "border-[#0f6b78] bg-[#dcefeb] sm:col-span-2 lg:col-span-1"
                : "border-[#cbd2d6] bg-[#fbfaf7]"
            }`}
          >
            <span
              className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${
                index === 0 ? "bg-[#0f6b78] text-white" : "bg-[#dde4e7] text-[#0f6b78]"
              }`}
            >
              <f.icon className="h-5 w-5" />
            </span>
            <h3 className="mt-4 font-heading text-lg font-bold text-[#102a43]">{f.titre}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#5c6b78]">{f.texte}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
