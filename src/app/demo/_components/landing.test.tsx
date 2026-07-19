import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Landing } from "./landing";

describe("demo landing", () => {
  it("keeps the mobile hero shrinkable inside the viewport", () => {
    const html = renderToStaticMarkup(<Landing onChoose={() => undefined} />);

    expect(html).toContain("min-w-0");
    expect(html).toContain("flex-wrap");
  });

  it("describes image and tax assistance without impossible guarantees", () => {
    const html = renderToStaticMarkup(<Landing onChoose={() => undefined} />);

    expect(html).not.toContain("Jamais d’erreur de TVA");
    expect(html).not.toContain("Une photo suffit");
    expect(html).toContain("Tu confirmes les quantités");
  });
});
