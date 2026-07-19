import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AuthShell } from "./auth-shell";

describe("AuthShell", () => {
  it("keeps account creation connected to the chantier workflow", () => {
    const html = renderToStaticMarkup(
      <AuthShell
        eyebrow="Espace artisan"
        title="Créer mon espace"
        description="Retrouve tes devis et tes clients."
      >
        <form aria-label="Test form" />
      </AuthShell>,
    );

    expect(html).toContain("Ton devis commence sur le chantier");
    expect(html).toContain("Photo ou voix");
    expect(html).toContain("Tes prix");
    expect(html).toContain("Validation avant envoi");
    expect(html).toContain('aria-label="Retour à l’accueil 1minpro"');
    expect(html).toContain('aria-label="Test form"');
  });
});
