import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Landing } from "./landing";

describe("demo landing", () => {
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
