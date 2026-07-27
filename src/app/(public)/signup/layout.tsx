import type { Metadata } from "next";

/**
 * Titre propre à l'inscription.
 *
 * La page est un composant client (`"use client"`) : elle ne peut pas exporter
 * `metadata` elle-même. Sans ce layout, l'onglet affiche le titre générique du
 * layout racine — indistinguable de la connexion ou de l'accueil quand l'artisan
 * a plusieurs onglets ouverts.
 */
export const metadata: Metadata = {
  title: "Créer mon espace — 1minpro",
  description:
    "Crée ton espace 1minpro en une minute : 3 devis IA gratuits par mois, sans carte bancaire.",
  alternates: { canonical: "/signup" },
};

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return children;
}
