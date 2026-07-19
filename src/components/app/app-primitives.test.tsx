import { renderToStaticMarkup } from "react-dom/server";
import Link from "next/link";
import { Hammer, Plus } from "lucide-react";
import { describe, expect, it } from "vitest";
import { DataTableShell } from "./data-table-shell";
import { EmptyState } from "./empty-state";
import { PageHeader } from "./page-header";

describe("authenticated product primitives", () => {
  it("renders a complete page heading with a visible action", () => {
    const html = renderToStaticMarkup(
      <PageHeader
        eyebrow="PILOTAGE"
        title="Mes devis"
        description="Tout ton suivi chantier au même endroit."
        action={<Link href="/app/devis/nouveau">Nouveau devis</Link>}
      />,
    );

    expect(html).toContain("PILOTAGE");
    expect(html).toContain("Mes devis");
    expect(html).toContain("Tout ton suivi chantier au même endroit.");
    expect(html).toContain("/app/devis/nouveau");
  });

  it("turns an empty collection into a guided next step", () => {
    const html = renderToStaticMarkup(
      <EmptyState
        icon={Hammer}
        title="Aucune prestation"
        description="Ajoute tes prix habituels pour gagner du temps."
        action={<button type="button"><Plus />Ajouter</button>}
      />,
    );

    expect(html).toContain("Aucune prestation");
    expect(html).toContain("Ajoute tes prix habituels pour gagner du temps.");
    expect(html).toContain("Ajouter");
    expect(html).toContain("border-dashed");
  });

  it("keeps wide data tables usable on small screens", () => {
    const html = renderToStaticMarkup(
      <DataTableShell label="Liste des devis">
        <table><tbody><tr><td>DEV-001</td></tr></tbody></table>
      </DataTableShell>,
    );

    expect(html).toContain('role="region"');
    expect(html).toContain('aria-label="Liste des devis"');
    expect(html).toContain("overflow-x-auto");
    expect(html).toContain("DEV-001");
  });
});
