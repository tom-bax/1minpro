import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CtaFinal } from "./cta-final";
import { FAQ } from "./faq";
import { Fonctionnalites } from "./fonctionnalites";
import { Footer } from "./footer";
import { Hero } from "./hero";
import { LandingHeader } from "./landing-header";
import { Preuve } from "./preuve";
import { Tarifs } from "./tarifs";

function render(component: React.ReactNode): string {
  return renderToStaticMarkup(component);
}

describe("marketing public experience", () => {
  it("shows the product workflow and a no-account demo in the first screen", () => {
    const html = render(<Hero />);

    expect(html).toContain("Le chantier dicte.");
    expect(html).toContain("Ton devis prend forme.");
    expect(html).toContain("tes propres prix");
    expect(html).toContain("Rien ne part sans ton accord");
    expect(html).toContain("DOSSIER CHANTIER");
    expect(html).toContain("Artisane mesurant précisément un mur en rénovation");
    expect(html).toContain("DEV-2026-018");
    expect(html).toContain('href="/demo"');
    expect(html).toContain("Sans carte bancaire");
  });

  it("distinguishes 1minpro from generic speed-first AI tools", () => {
    const html = [render(<Hero />), render(<Preuve />)].join("\n");

    expect(html).toContain("Pensé pour l’artisan seul");
    expect(html).toContain("Tu gardes le dernier mot");
    expect(html).not.toMatch(/magique|révolutionnaire|devis parfait/i);
  });

  it("uses construction details as accents without turning the page into a rigid grid", () => {
    const html = [
      render(<Hero />),
      render(<Fonctionnalites />),
      render(<Tarifs />),
      render(<CtaFinal />),
    ].join("\n");

    expect(html).toContain('data-visual-language="chantier-humain"');
    expect(html).toContain("SECTION 01");
    expect(html).toContain("REPÈRE");
    expect(html).toContain("COTE");
    expect(html.match(/border-2/g)?.length ?? 0).toBeLessThanOrEqual(6);
    expect(html).toContain("rounded-xl");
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

  // Sur un <details>, seul le <summary> est cliquable. Un padding porté par le
  // <details> fabrique une bande morte tout autour de la question : au doigt on
  // vise la ligne visible et rien ne s'ouvre. Le padding doit rester sur le
  // <summary> pour que la zone tapable épouse la ligne qu'on voit.
  it("makes the whole visible FAQ row tappable, not just the text", () => {
    const html = render(<FAQ />);

    const details = html.match(/<details[^>]*>/g) ?? [];
    expect(details.length).toBeGreaterThan(0);
    for (const tag of details) {
      expect(tag).not.toMatch(/class="[^"]*\bp[xy]?-\d/);
    }

    const summaries = html.match(/<summary[^>]*>/g) ?? [];
    expect(summaries.length).toBe(details.length);
    for (const tag of summaries) {
      expect(tag).toMatch(/class="[^"]*\bpx-5\b/);
      expect(tag).toMatch(/class="[^"]*\bpy-5\b/);
    }
  });
});
