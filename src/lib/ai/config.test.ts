import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  AI_TIMEOUT_MS,
  AI_MAX_RETRIES,
  MAX_DURATION_SECONDES,
  MARGE_RENDU_MS,
} from "@/lib/ai/config";

/**
 * Cohérence entre le délai que le CODE s'accorde et celui que la PLATEFORME
 * accorde au code.
 *
 * `generateDevis` valait 90 s alors qu'aucune fonction serverless ne vit aussi
 * longtemps sur les plans courants : la plateforme coupait la fonction avant que
 * le code ait pu rendre `AI_TIMEOUT_MESSAGE`. Tout le soin mis à traduire les
 * pannes en français était donc annulé par une valeur d'un fichier de config, et
 * l'artisan recevait une erreur d'infrastructure sur le geste central du produit.
 *
 * Rien dans le code ne reliait ces deux nombres. Ce test les relie.
 */

/** Segments qui hébergent un appel IA, avec l'usage qu'ils déclenchent. */
const SEGMENTS: Array<{ fichier: string; usage: keyof typeof AI_TIMEOUT_MS }> = [
  { fichier: "src/app/(app)/app/devis/nouveau/page.tsx", usage: "generateDevis" },
  { fichier: "src/app/(app)/app/prestations/page.tsx", usage: "importPrestations" },
  { fichier: "src/app/demo/page.tsx", usage: "demo" },
  { fichier: "src/app/api/chat/devis/[devisId]/route.ts", usage: "chatDevis" },
];

function maxDurationDeclare(fichier: string): number | null {
  const src = readFileSync(join(process.cwd(), fichier), "utf8");
  const m = src.match(/export const maxDuration\s*=\s*(\d+)/);
  return m ? Number(m[1]) : null;
}

describe("délais IA vs durée de vie de la fonction", () => {
  it.each(SEGMENTS)("$fichier déclare une durée maximale", ({ fichier }) => {
    // Sans déclaration, c'est le défaut de la plateforme qui s'applique — une
    // valeur qu'aucun test ne peut lire et qui change avec le plan.
    expect(maxDurationDeclare(fichier)).not.toBeNull();
  });

  it.each(SEGMENTS)("$fichier laisse au code le temps de répondre", ({ fichier, usage }) => {
    const limiteMs = maxDurationDeclare(fichier)! * 1000;
    // Budget RÉEL, reprises comprises : le SDK réessaie APRÈS le délai écoulé,
    // donc une reprise double l'attente. Compter le délai seul laissait croire
    // qu'on tenait dans l'enveloppe alors qu'on la dépassait du double.
    const budgetReel = AI_TIMEOUT_MS[usage] * (1 + AI_MAX_RETRIES) + MARGE_RENDU_MS;
    // L'échec doit toujours venir du code, qui sait quoi dire à l'artisan, et
    // jamais de la plateforme, qui ne sait rien dire.
    expect(budgetReel).toBeLessThanOrEqual(limiteMs);
  });

  it("ne déclare pas plus que le plafond garanti par tous les plans", () => {
    for (const { fichier } of SEGMENTS) {
      expect(maxDurationDeclare(fichier)).toBeLessThanOrEqual(MAX_DURATION_SECONDES);
    }
  });

  it("garde tous les délais IA sous ce même plafond", () => {
    for (const [usage, ms] of Object.entries(AI_TIMEOUT_MS)) {
      expect(ms, usage).toBeLessThan(MAX_DURATION_SECONDES * 1000);
    }
  });
});
