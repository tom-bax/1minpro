import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CtaFinal } from "./cta-final";
import { FAQ } from "./faq";
import { Fonctionnalites } from "./fonctionnalites";
import { Footer } from "./footer";
import { Hero } from "./hero";
import { LandingHeader } from "./landing-header";
import { Tarifs } from "./tarifs";

function render(component: React.ReactNode): string {
  return renderToStaticMarkup(component);
}

describe("marketing public experience", () => {
  it("shows the product workflow and a no-account demo in the first screen", () => {
    const html = render(<Hero />);

    expect(html).toContain("Une visite terrain.");
    expect(html).toContain("DOSSIER CHANTIER");
    expect(html).toContain("Artisane mesurant précisément un mur en rénovation");
    expect(html).toContain("DEV-2026-018");
    expect(html).toContain('href="/demo"');
    expect(html).toContain("Sans carte bancaire");
  });

  it("uses a recognisable construction-document visual language", () => {
    const html = [
      render(<Hero />),
      render(<Fonctionnalites />),
      render(<Tarifs />),
      render(<CtaFinal />),
    ].join("\n");

    expect(html).toContain('data-visual-language="chantier-technique"');
    expect(html).toContain("SECTION 01");
    expect(html).toContain("REPÈRE");
    expect(html).toContain("COTE");
  });

  it("keeps every acquisition surface connected to the demo or signup", () => {
    const html = [
      render(<LandingHeader />),
      render(<Tarifs />),
      render(<CtaFinal />),
      render(<Footer />),
    ].join("\n");

    expect(html).toContain('href="/demo"');
    expect(html).toContain('href="/signup"');
    expect(html).toContain('href="/login"');
    expect(html).toContain('href="/mentions-legales"');
    expect(html).toContain('href="/confidentialite"');
  });

  it("does not claim unshipped electronic invoicing readiness", () => {
    const html = [render(<Fonctionnalites />), render(<FAQ />)].join("\n");

    expect(html).not.toMatch(/pr[eê]t[^.]{0,40}facture électronique 2026/i);
    expect(html).toContain("1er septembre 2027");
  });

  it("keeps tax suggestions subject to the artisan's final verification", () => {
    const html = render(<Hero />);

    expect(html).not.toMatch(/bonne TVA/i);
    expect(html).toContain("TVA à vérifier");
  });
});
