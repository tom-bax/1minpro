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
      <section id="fonctionnalites" className="py-20 bg-card">
        <div className="container mx-auto max-w-5xl px-4">
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-bold text-foreground">
              Tout ce dont tu as besoin
            </h2>
            <p className="mt-3 text-muted-foreground">
              Un outil conçu pour les artisans, pas pour les comptables.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {features.map((f) => (
              <Card key={f.title} className="border-border">
                <CardHeader className="pb-3">
                  <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                    <f.icon className="h-5 w-5 text-primary" />
                  </div>
                  <h3 className="font-semibold text-foreground">{f.title}</h3>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">{f.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Pour qui */}
      <section className="py-20 bg-card">
        <div className="container mx-auto max-w-5xl px-4 text-center">
          <h2 className="mb-3 text-3xl font-bold text-foreground">Pour qui ?</h2>
          <p className="mb-12 text-muted-foreground">
            1minpro est fait pour tous les artisans du bâtiment.
          </p>
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-5 md:grid-cols-9">
            {metiers.map((m) => (
              <div
                key={m.nom}
                className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card p-3 shadow-sm"
              >
                <span className="text-2xl">{m.emoji}</span>
                <span className="text-xs font-medium text-foreground">
                  {m.nom}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Comment ça marche */}
      <section id="comment-ca-marche" className="py-20 bg-card">
        <div className="container mx-auto max-w-5xl px-4">
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-bold text-foreground">
              Comment ça marche ?
            </h2>
          </div>
          <div className="grid gap-8 md:grid-cols-3">
            {etapes.map((e) => (
              <div key={e.numero} className="text-center">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold text-lg">
                  {e.numero}
                </div>
                <h3 className="mb-2 font-semibold text-foreground">{e.titre}</h3>
                <p className="text-sm text-muted-foreground">{e.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA bas */}
      <section className="py-20 bg-primary">
        <div className="container mx-auto max-w-2xl px-4 text-center">
          <h2 className="mb-4 text-3xl font-bold text-foreground">
            Commence ton essai 14 jours
          </h2>
          <p className="mb-8 text-primary-foreground/80">
            Sans carte bancaire. Configuration en 2 minutes.
          </p>
          <a
            href="/signup"
            className="inline-flex items-center gap-2 rounded-lg bg-card px-8 py-3 font-semibold text-primary shadow hover:bg-primary/10 transition-colors"
          >
            Créer mon compte gratuit
          </a>
        </div>
      </section>
    </>
  );
}
