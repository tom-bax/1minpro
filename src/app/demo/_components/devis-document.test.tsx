import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DevisDocument } from "./devis-document";
import { buildDemoDevis } from "@/lib/demo/generator";

const FIXED = new Date(2026, 5, 1, 12, 0, 0);
const devis = buildDemoDevis(
  "plombier",
  "rénovation complète salle de bain 6 m²",
  { now: FIXED },
);

describe("document de devis de la démo", () => {
  it("laisse atteindre toutes les colonnes du tableau sur téléphone", () => {
    const html = renderToStaticMarkup(
      <DevisDocument devis={devis} accent="#f47a2a" />,
    );

    // Le tableau compte 6 colonnes : dans 375 px il déborde forcément. Il doit
    // rester DÉFILABLE, jamais rogné — sinon « Total HT » devient inatteignable.
    expect(html).toContain("overflow-x-auto");
    expect(html).not.toMatch(/class="mt-6 overflow-hidden rounded-xl/);
  });

  it("expose la zone défilable au clavier et aux lecteurs d'écran", () => {
    const html = renderToStaticMarkup(
      <DevisDocument devis={devis} accent="#f47a2a" />,
    );

    expect(html).toContain('aria-label="Détail des postes du devis"');
    expect(html).toContain('role="region"');
    expect(html).toContain('tabindex="0"');
  });

  it("garde les colonnes lisibles au lieu de les écraser", () => {
    const html = renderToStaticMarkup(
      <DevisDocument devis={devis} accent="#f47a2a" />,
    );

    expect(html).toContain("min-w-[420px]");
    expect(html).toContain("Total HT");
    expect(html).toContain("P.U. HT");
  });
});
