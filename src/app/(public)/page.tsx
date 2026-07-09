import type { Metadata } from "next";
import "./landing.css";
import { LandingHeader } from "@/components/marketing/landing-header";
import { Hero } from "@/components/marketing/hero";
import { Preuve } from "@/components/marketing/preuve";
import { ProblemeSolution } from "@/components/marketing/probleme-solution";
import { CommentCaMarche } from "@/components/marketing/comment-ca-marche";
import { Fonctionnalites } from "@/components/marketing/fonctionnalites";
import { Tarifs } from "@/components/marketing/tarifs";
import { FAQ, FAQ_ITEMS } from "@/components/marketing/faq";
import { CtaFinal } from "@/components/marketing/cta-final";
import { Footer } from "@/components/marketing/footer";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://1minpro.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "1minpro — Le devis en 1 minute avec l'IA, pour les artisans du bâtiment",
  description:
    "Génère un devis professionnel en 1 minute depuis une photo de ton chantier. Devis IA calibré sur tes prix, signature en ligne, relances et facturation conforme. Essai gratuit, sans carte bancaire.",
  keywords: [
    "logiciel devis bâtiment",
    "devis IA artisan",
    "devis à partir d'une photo",
    "logiciel facturation artisan",
    "devis facture BTP",
    "logiciel devis plaquiste",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: SITE_URL,
    siteName: "1minpro",
    title: "1minpro — Le devis en 1 minute avec l'IA",
    description:
      "Photo du chantier → devis pro chiffré en 1 minute. Signature en ligne, relances, facturation conforme. Essai gratuit.",
    images: [{ url: "/brand/app-icon-teal.png", width: 100, height: 100, alt: "1minpro" }],
  },
  twitter: {
    card: "summary",
    title: "1minpro — Le devis en 1 minute avec l'IA",
    description: "Photo du chantier → devis pro en 1 minute. Pour les artisans du bâtiment.",
    images: ["/brand/app-icon-teal.png"],
  },
};

/** Données structurées (SEO) — application + FAQ. */
function JsonLd() {
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "1minpro",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        url: SITE_URL,
        description:
          "Logiciel de devis et facturation par IA pour les artisans du bâtiment : devis en 1 minute depuis une photo, signature en ligne, relances et facturation conforme.",
        offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
      },
      {
        "@type": "FAQPage",
        mainEntity: FAQ_ITEMS.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.r },
        })),
      },
    ],
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}

export default function LandingPage() {
  return (
    <div className="lp-grain relative flex min-h-screen flex-col">
      {/* Atmosphère : grille de plan d'architecte en fond de la zone haute. */}
      <div aria-hidden className="lp-blueprint pointer-events-none absolute inset-x-0 top-0 h-[900px]" />
      <JsonLd />
      <div className="relative">
        <LandingHeader />
        <main className="flex-1">
        <Hero />
        <Preuve />
        <ProblemeSolution />
        <CommentCaMarche />
        <Fonctionnalites />
        <Tarifs />
        <FAQ />
        <CtaFinal />
        </main>
        <Footer />
      </div>
    </div>
  );
}
