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

  it("laisse respirer un total long au lieu de le rogner", () => {
    // Depuis que le total est exact, le libelle de /app/devis peut AVOUER une
    // troncature : « 1 240 devis au total · les 1 000 plus recents sont listes
    // ci-dessous ». Un `truncate` ou un `whitespace-nowrap` sur ce paragraphe
    // couperait justement la partie qui l'avoue — et on retomberait sur un
    // total qui a l'air complet. C'est le defaut qu'on vient de corriger.
    const libelle =
      "1\u202f240 devis au total · les 1\u202f000 plus récents sont listés ci-dessous · retrouve chaque chantier et son avancement.";
    const html = renderToStaticMarkup(
      <PageHeader eyebrow="CHIFFRAGE" title="Mes devis" description={libelle} />,
    );

    expect(html).toContain("les 1\u202f000 plus récents sont listés ci-dessous");

    const paragraphe = html.match(/<p class="mt-2[^"]*"/)?.[0] ?? "";
    expect(paragraphe).not.toBe("");
    for (const rognage of ["truncate", "whitespace-nowrap", "text-ellipsis", "line-clamp"]) {
      expect(paragraphe).not.toContain(rognage);
    }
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
