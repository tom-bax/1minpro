import type { Metadata } from "next";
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
  title: "1minpro — Une photo, tes prix, le devis est prêt",
  description:
    "Photographie ou décris ton chantier : 1minpro prépare un devis professionnel avec tes prix, prêt à vérifier. Test gratuit, sans inscription.",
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
    title: "1minpro — Une photo, tes prix, le devis est prêt",
    description:
      "Photo ou note vocale du chantier → devis professionnel avec tes tarifs, prêt à vérifier. Test gratuit, sans inscription.",
    images: [{ url: "/brand/social-card.png", width: 1200, height: 630, alt: "1minpro — Le devis prend forme pendant que le chantier est encore frais" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "1minpro — Une photo, tes prix, le devis est prêt",
    description: "Photo ou note vocale du chantier → devis professionnel avec tes tarifs. Pour les artisans du bâtiment.",
    images: ["/brand/social-card.png"],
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
          "Logiciel de devis et facturation assisté par IA pour les artisans du bâtiment : génération depuis une photo ou une description, tarifs personnalisés, signature en ligne et facturation.",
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
    <div className="lp-light flex min-h-screen flex-col bg-background text-foreground">
      <JsonLd />
      <div className="relative">
        <LandingHeader />
        <main id="main-content" className="flex-1">
          <Hero />
          <Preuve />
          <CommentCaMarche />
          <ProblemeSolution />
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
