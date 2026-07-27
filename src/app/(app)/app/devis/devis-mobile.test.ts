import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Garde-fou de mise en page : les écrans de devis côté artisan doivent rester
 * lisibles sur un téléphone.
 *
 * La grille à 6 colonnes réclame 420 px de largeurs FIXES (80+80+100+70+90 +
 * marges + padding). Sur un iPhone SE (375 px), « PU HT », « TVA » et
 * « Total HT » sortent de l'écran — et comme le conteneur est `overflow-hidden`,
 * elles deviennent inatteignables : pas de défilement, pas de pincement.
 *
 * Ce gabarit ne doit donc JAMAIS s'appliquer sans point de rupture. Vérifié sur
 * la source parce que ces écrans dépendent de données authentifiées : un test de
 * rendu classique ne les atteint pas.
 */

const FIXED_TEMPLATE = "grid-cols-[1fr_80px_80px_100px_70px_90px]";

const ECRANS = [
  "src/app/(app)/app/devis/[id]/page.tsx",
  "src/app/(app)/app/devis/nouveau/_components/generate-form.tsx",
];

describe("écrans de devis — lisibilité sur téléphone", () => {
  it.each(ECRANS)("n'applique la grille fixe qu'à partir de sm: dans %s", (rel) => {
    const src = readFileSync(path.join(process.cwd(), rel), "utf8");

    const occurrences = [...src.matchAll(new RegExp(`(.{3})${escapeRegex(FIXED_TEMPLATE)}`, "g"))];
    expect(occurrences.length).toBeGreaterThan(0);

    for (const [, prefix] of occurrences) {
      expect(prefix).toBe("sm:");
    }
  });

  it.each(ECRANS)("empile les postes avec un gabarit mobile dans %s", (rel) => {
    const src = readFileSync(path.join(process.cwd(), rel), "utf8");

    // En dessous de sm, chaque poste se lit en deux colonnes libellé/valeur.
    expect(src).toContain("grid-cols-2");
    // Et l'en-tête de colonnes, inutile une fois les libellés en ligne, disparaît.
    expect(src).toMatch(/hidden[^"]*sm:grid/);
  });
});

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
