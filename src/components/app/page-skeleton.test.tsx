import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PageSkeleton } from "./page-skeleton";

describe("squelette d'écran", () => {
  it("s'annonce comme un chargement, pas comme un contenu", () => {
    const html = renderToStaticMarkup(<PageSkeleton />);

    // Sans ça, un lecteur d'écran énonce une page vide sans dire qu'elle charge.
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("Chargement en cours");
  });

  it("montre la forme de l'écran qui arrive", () => {
    const html = renderToStaticMarkup(<PageSkeleton />);

    // Un sablier ne dit rien ; une silhouette dit ce qui va s'afficher.
    expect(html).toContain('data-slot="skeleton"');
    expect(html).toContain("animate-pulse");
    expect(html).toContain("product-panel");
  });
});

// Une frontière de chargement absente ne casse rien — elle laisse simplement
// l'écran figé sur la page précédente pendant toute la requête. C'est
// exactement le défaut corrigé : ce test empêche sa réapparition silencieuse.
describe("frontières de chargement", () => {
  it.each([
    ["le compagnon (/app/**)", "src/app/(app)/app/loading.tsx"],
    ["le devis public lu par le client", "src/app/(public)/devis/[token]/loading.tsx"],
  ])("existe pour %s", (_libelle, rel) => {
    const abs = path.join(process.cwd(), rel);
    expect(existsSync(abs)).toBe(true);
    expect(readFileSync(abs, "utf8")).toContain("export default function Loading");
  });
});
