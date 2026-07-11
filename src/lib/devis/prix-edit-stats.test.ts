import { describe, it, expect } from "vitest";
import { computePrixEditStats, type PrixObservationRow } from "@/lib/devis/prix-edit-stats";

function obs(edite: boolean, ecart_pct: number | null, day: number): PrixObservationRow {
  return { edite, ecart_pct, created_at: `2026-07-${String(day).padStart(2, "0")}T00:00:00Z` };
}

describe("computePrixEditStats", () => {
  it("renvoie des null sur un jeu vide", () => {
    const s = computePrixEditStats([]);
    expect(s.total).toBe(0);
    expect(s.editRatePct).toBeNull();
    expect(s.trend).toBeNull();
  });

  it("calcule le taux d'édition global", () => {
    const rows = [obs(true, 10, 1), obs(false, null, 2), obs(true, -20, 3), obs(false, null, 4)];
    const s = computePrixEditStats(rows);
    expect(s.total).toBe(4);
    expect(s.editRatePct).toBe(50); // 2 éditées / 4
  });

  it("calcule l'écart absolu moyen sur les lignes éditées", () => {
    const rows = [obs(true, 10, 1), obs(true, -30, 2), obs(false, null, 3)];
    const s = computePrixEditStats(rows);
    expect(s.avgAbsEcartPct).toBe(20); // (|10| + |-30|) / 2
  });

  it("ne calcule pas de tendance sous le seuil de volume", () => {
    const rows = [obs(true, 10, 1), obs(false, null, 2)];
    expect(computePrixEditStats(rows).trend).toBeNull();
  });

  it("détecte une tendance à la baisse (l'IA apprend)", () => {
    // Début (plus ancien) : tout corrigé. Récent : plus rien corrigé.
    const rows = [
      obs(true, 30, 1), obs(true, 25, 2), obs(true, 20, 3), // earlier → 100%
      obs(false, null, 10), obs(false, null, 11), obs(false, null, 12), // recent → 0%
    ];
    const s = computePrixEditStats(rows);
    expect(s.earlierRatePct).toBe(100);
    expect(s.recentRatePct).toBe(0);
    expect(s.trend).toBe("improving");
  });

  it("détecte une hausse et la stabilité", () => {
    const worsening = [
      obs(false, null, 1), obs(false, null, 2), obs(false, null, 3),
      obs(true, 10, 10), obs(true, 10, 11), obs(true, 10, 12),
    ];
    expect(computePrixEditStats(worsening).trend).toBe("worsening");

    const stable = [
      obs(true, 10, 1), obs(false, null, 2), obs(true, 10, 3),
      obs(true, 10, 10), obs(false, null, 11), obs(true, 10, 12),
    ];
    expect(computePrixEditStats(stable).trend).toBe("stable");
  });
});
