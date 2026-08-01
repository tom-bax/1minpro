import type { Metadata } from "next";
import { DemoApp } from "./_components/demo-app";

export const metadata: Metadata = {
  title: "Démo 1minpro — Ton devis pro en 1 minute",
  description:
    "Teste la génération de devis par IA pour les 9 métiers du BTP. Décris ton chantier, reçois un devis professionnel chiffré en une minute.",
  robots: { index: false, follow: false },
};

/**
 * Cette page héberge une Server Action qui appelle le modèle : sa durée est
 * celle de la fonction serverless, pas celle du rendu.
 *
 * Sans déclaration, la plateforme applique son défaut — largement inférieur au
 * délai de l'appel IA — et coupe la fonction AVANT que le code ait pu rendre son
 * message d'erreur soigné. L'artisan reçoit alors une page d'erreur brute de la
 * plateforme, sur le geste central du produit.
 *
 * 60 s est le plafond garanti par tous les plans Vercel ; les délais applicatifs
 * de `AI_TIMEOUT_MS` sont calés dessous pour que l'échec vienne toujours du code,
 * qui sait quoi dire, et jamais de la plateforme, qui ne sait rien dire.
 */
export const maxDuration = 60;

// Route publique autonome : pas d'auth (aucun middleware ne garde /demo),
// pas d'accès DB au rendu. Fonctionne avec ou sans clé API.
export default function DemoPage() {
  return <DemoApp />;
}
