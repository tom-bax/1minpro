import { Bot, Users, Send } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

const features = [
  {
    icon: Bot,
    title: "Génération IA",
    description:
      "Décris ton chantier en quelques mots. L'IA produit un devis détaillé avec lignes, prix et TVA en moins d'une minute.",
  },
  {
    icon: Users,
    title: "CRM intégré",
    description:
      "Ton carnet de clients dans l'appli. Retrouve l'historique de chaque chantier, relance automatiquement les devis en attente.",
  },
  {
    icon: Send,
    title: "Envoi en 1 clic",
    description:
      "Envoie ton devis par email depuis l'appli. Le client signe en ligne, tu reçois la confirmation instantanément.",
  },
];

const metiers = [
  { nom: "Plombier", emoji: "🔧" },
  { nom: "Électricien", emoji: "⚡" },
  { nom: "Peintre", emoji: "🎨" },
  { nom: "Maçon", emoji: "🧱" },
  { nom: "Menuisier", emoji: "🪵" },
  { nom: "Carreleur", emoji: "🏠" },
  { nom: "Couvreur", emoji: "🏗️" },
  { nom: "Chauffagiste", emoji: "🔥" },
  { nom: "Plaquiste", emoji: "🔨" },
];

const etapes = [
  {
    numero: "1",
    titre: "Décris",
    description:
      "Tape ton chantier en langage naturel : \"pose carrelage 20m² salle de bain, dépose ancien carrelage\".",
  },
  {
    numero: "2",
    titre: "Génère",
    description:
      "L'IA produit un devis structuré avec main d'œuvre, fournitures, TVA et total TTC.",
  },
  {
    numero: "3",
    titre: "Envoie",
    description:
      "Personnalise si besoin, puis envoie directement à ton client par email. Il signe en ligne.",
  },
];

export function Features() {
  return (
    <>
      {/* Features */}
      <section id="fonctionnalites" className="py-20 bg-white">
        <div className="container mx-auto max-w-5xl px-4">
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-bold text-slate-900">
              Tout ce dont tu as besoin
            </h2>
            <p className="mt-3 text-slate-500">
              Un outil conçu pour les artisans, pas pour les comptables.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {features.map((f) => (
              <Card key={f.title} className="border-slate-200">
                <CardHeader className="pb-3">
                  <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50">
                    <f.icon className="h-5 w-5 text-blue-600" />
                  </div>
                  <h3 className="font-semibold text-slate-900">{f.title}</h3>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-slate-500">{f.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Pour qui */}
      <section className="py-20 bg-slate-50">
        <div className="container mx-auto max-w-5xl px-4 text-center">
          <h2 className="mb-3 text-3xl font-bold text-slate-900">Pour qui ?</h2>
          <p className="mb-12 text-slate-500">
            1minpro est fait pour tous les artisans du bâtiment.
          </p>
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-5 md:grid-cols-9">
            {metiers.map((m) => (
              <div
                key={m.nom}
                className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
              >
                <span className="text-2xl">{m.emoji}</span>
                <span className="text-xs font-medium text-slate-700">
                  {m.nom}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Comment ça marche */}
      <section id="comment-ca-marche" className="py-20 bg-white">
        <div className="container mx-auto max-w-5xl px-4">
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-bold text-slate-900">
              Comment ça marche ?
            </h2>
          </div>
          <div className="grid gap-8 md:grid-cols-3">
            {etapes.map((e) => (
              <div key={e.numero} className="text-center">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-600 text-white font-bold text-lg">
                  {e.numero}
                </div>
                <h3 className="mb-2 font-semibold text-slate-900">{e.titre}</h3>
                <p className="text-sm text-slate-500">{e.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA bas */}
      <section className="py-20 bg-blue-600">
        <div className="container mx-auto max-w-2xl px-4 text-center">
          <h2 className="mb-4 text-3xl font-bold text-white">
            Commence ton essai 14 jours
          </h2>
          <p className="mb-8 text-blue-100">
            Sans carte bancaire. Configuration en 2 minutes.
          </p>
          <a
            href="/signup"
            className="inline-flex items-center gap-2 rounded-lg bg-white px-8 py-3 font-semibold text-blue-600 shadow hover:bg-blue-50 transition-colors"
          >
            Créer mon compte gratuit
          </a>
        </div>
      </section>
    </>
  );
}
