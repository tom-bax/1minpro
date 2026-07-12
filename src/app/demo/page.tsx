import type { Metadata } from "next";
import { DemoApp } from "./_components/demo-app";

export const metadata: Metadata = {
  title: "Démo 1minpro — Ton devis pro en 1 minute",
  description:
    "Teste la génération de devis par IA pour les 9 métiers du BTP. Décris ton chantier, reçois un devis professionnel chiffré en une minute.",
  robots: { index: false, follow: false },
};

// Route publique autonome : pas d'auth (aucun middleware ne garde /demo),
// pas d'accès DB au rendu. Fonctionne avec ou sans clé API.
export default function DemoPage() {
  return <DemoApp />;
}
