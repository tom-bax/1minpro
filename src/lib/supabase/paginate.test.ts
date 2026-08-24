import { describe, expect, it } from "vitest";
import {
  fetchAllRows,
  SUPABASE_MAX_ROWS,
  DEFAULT_MAX_PAGES,
  type PageFetcher,
} from "./paginate";

/**
 * Source en mémoire qui imite le comportement de tranche de Supabase.
 *
 * Les tranches sont produites À LA DEMANDE, jamais matérialisées d'avance.
 * La version précédente allouait `Array.from({ length: total })` — soit dix
 * millions d'entiers pour le test du garde-fou de pages, qui n'en lit que trois
 * mille. Ce test prenait alors 20 s et expirait dès que la machine était
 * chargée : un échec qui ne disait rien du code, mais qui rendait toute la
 * suite non concluante au hasard.
 */
function source(total: number, pageSize: number): {
  fetch: PageFetcher<number>;
  calls: Array<[number, number]>;
} {
  const calls: Array<[number, number]> = [];
  return {
    calls,
    fetch: async (from, to) => {
      calls.push([from, to]);
      // Supabase plafonne la tranche : jamais plus de pageSize lignes, et
      // jamais au-delà de la fin de la table (ce que faisait `slice`).
      const fin = Math.min(to + 1, from + pageSize, total);
      const data: number[] = [];
      for (let i = from; i < fin; i++) data.push(i);
      return { data, error: null };
    },
  };
}

describe("fetchAllRows", () => {
  it("ramène toutes les lignes au-delà du plafond de 1000", async () => {
    const { fetch } = source(2500, 1000);
    const r = await fetchAllRows(fetch);

    expect(r.rows.length).toBe(2500);
    expect(r.truncated).toBe(false);
    expect(r.error).toBeNull();
  });

  it("s'arrête dès la première tranche incomplète", async () => {
    const { fetch, calls } = source(1500, 1000);
    const r = await fetchAllRows(fetch);

    expect(r.rows.length).toBe(1500);
    expect(calls.length).toBe(2);
  });

  it("demande une tranche de plus quand le total tombe pile sur le plafond", async () => {
    const { fetch, calls } = source(1000, 1000);
    const r = await fetchAllRows(fetch);

    // 1000 lignes pile : impossible de savoir s'il en reste sans redemander.
    expect(r.rows.length).toBe(1000);
    expect(calls.length).toBe(2);
    expect(r.truncated).toBe(false);
  });

  it("ne fait qu'un seul aller-retour sous le plafond", async () => {
    const { fetch, calls } = source(12, 1000);
    const r = await fetchAllRows(fetch);

    expect(r.rows.length).toBe(12);
    expect(calls.length).toBe(1);
  });

  it("gère une table vide", async () => {
    const { fetch } = source(0, 1000);
    const r = await fetchAllRows(fetch);

    expect(r.rows).toEqual([]);
    expect(r.truncated).toBe(false);
  });

  it("signale la troncature plutôt que de boucler sans fin", async () => {
    const { fetch } = source(10_000_000, 1000);
    const r = await fetchAllRows(fetch, { maxPages: 3 });

    expect(r.rows.length).toBe(3000);
    expect(r.truncated).toBe(true);
  });

  // Un total partiel remonté comme complet ferait afficher un CA faux sans
  // que rien ne le signale — exactement le défaut qu'on corrige.
  it("remonte l'erreur au lieu de faire passer un total partiel pour complet", async () => {
    let call = 0;
    const boom: PageFetcher<number> = async (from) => {
      call++;
      if (call === 1) return { data: Array.from({ length: 1000 }, (_, i) => from + i), error: null };
      return { data: null, error: { message: "réseau" } };
    };

    const r = await fetchAllRows(boom);

    expect(r.rows.length).toBe(1000);
    expect(r.truncated).toBe(true);
    expect(r.error).toEqual({ message: "réseau" });
  });

  it("expose des valeurs par défaut cohérentes avec le plafond Supabase", () => {
    expect(SUPABASE_MAX_ROWS).toBe(1000);
    expect(DEFAULT_MAX_PAGES).toBeGreaterThan(1);
  });
});
