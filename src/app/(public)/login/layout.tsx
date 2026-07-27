import type { Metadata } from "next";

/**
 * Titre propre à la connexion — même raison que `signup/layout.tsx` : la page
 * est un composant client et ne peut pas exporter `metadata`.
 */
export const metadata: Metadata = {
  title: "Connexion — 1minpro",
  description: "Connecte-toi à ton espace 1minpro : tes devis, tes clients et tes tarifs.",
  alternates: { canonical: "/login" },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
