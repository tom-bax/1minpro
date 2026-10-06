import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Landing } from "./landing";

describe("demo landing", () => {
  afterEach(() => vi.useRealTimers());

  /**
   * LE PREMIER RENDU NE DOIT PAS DÉPENDRE DE L'HORLOGE.
   *
   * Ce garde-fou vient d'un défaut mesuré en production, et c'est le seul
   * contrôle capable de le voir.
   *
   * `/demo` est une page STATIQUE : son HTML est fabriqué une fois, au
   * déploiement. Le devis vitrine se datait avec `new Date()` — donc le jour du
   * BUILD dans le HTML servi, et le jour de la VISITE dans le navigateur. Dès
   * le lendemain les deux textes divergeaient et React refusait l'hydratation
   * (erreur #418) : il jetait le HTML reçu pour tout re-rendre, sur la page
   * d'acquisition, et sur le réseau où ça coûte le plus cher.
   *
   * Relevé sur https://1minpro.com/demo le 2026-10-06, 26 jours après le
   * déploiement :
   *     HTML servi         « Émis le 10/09/2026 · Valable jusqu'au 10/10/2026 »
   *     après hydratation  « Émis le 06/10/2026 · Valable jusqu'au 05/11/2026 »
   *
   * POURQUOI RIEN NE L'AVAIT VU. En local, le build et le navigateur se suivent
   * de quelques minutes : les deux dates tombent le même jour, et le défaut
   * n'existe pas. Il n'apparaît qu'une fois le déploiement vieux d'un jour, puis
   * il grandit tout seul. Aucune exécution locale ne pouvait le produire — ce
   * test le produit en déplaçant l'horloge, ce que la vraie vie fait seule.
   */
  it("rend un HTML identique quel que soit le jour — sinon l'hydratation casse", () => {
    vi.useFakeTimers();

    vi.setSystemTime(new Date("2026-09-10T08:00:00Z"));
    const auDeploiement = renderToStaticMarkup(<Landing onChoose={() => undefined} />);

    vi.setSystemTime(new Date("2026-10-06T08:00:00Z"));
    const vingtSixJoursPlusTard = renderToStaticMarkup(<Landing onChoose={() => undefined} />);

    expect(vingtSixJoursPlusTard).toBe(auDeploiement);
  });

  it("keeps the mobile hero shrinkable inside the viewport", () => {
    const html = renderToStaticMarkup(<Landing onChoose={() => undefined} />);

    expect(html).toContain("min-w-0");
    expect(html).toContain("flex-wrap");
  });

  // Même invariant que la FAQ de la landing publique : le padding appartient au
  // <summary> (seul élément cliquable), jamais au <details> — sinon la ligne
  // visible ne réagit pas au doigt.
  it("makes the whole visible FAQ row tappable, not just the text", () => {
    const html = renderToStaticMarkup(<Landing onChoose={() => undefined} />);

    const details = html.match(/<details[^>]*>/g) ?? [];
    expect(details.length).toBeGreaterThan(0);
    for (const tag of details) {
      expect(tag).not.toMatch(/class="[^"]*\bp[xy]?-\d/);
    }

    const summaries = html.match(/<summary[^>]*>/g) ?? [];
    expect(summaries.length).toBe(details.length);
    for (const tag of summaries) {
      expect(tag).toMatch(/class="[^"]*\bp-4\b/);
    }
  });

  it("describes image and tax assistance without impossible guarantees", () => {
    const html = renderToStaticMarkup(<Landing onChoose={() => undefined} />);

    expect(html).not.toContain("Jamais d’erreur de TVA");
    expect(html).not.toContain("Une photo suffit");
    expect(html).toContain("Tu confirmes les quantités");
  });
});
