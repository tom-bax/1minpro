import type { Metadata } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

// Typographie « Temps maîtrisé » : Inter pour lire, Bricolage Grotesque pour guider.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "1minpro — Le compagnon devis des artisans",
  description:
    "Photo ou voix du chantier, tarifs de l’artisan, devis prêt à relire : 1minpro raccourcit le chemin entre la visite et l’envoi au client.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`dark ${inter.variable} ${bricolage.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster richColors position="top-center" />
        {/* Mesure d'audience sans cookie (Vercel Web Analytics) — voir lib/analytics.ts. */}
        <Analytics />
      </body>
    </html>
  );
}
