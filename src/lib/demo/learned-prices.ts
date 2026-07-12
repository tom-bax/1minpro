// « L'IA qui apprend tes prix » — surcharges de prix par métier, mémorisées.
// Stockage localStorage (zéro config), clé par métier puis par référence de
// prestation. Le moteur de devis applique ces prix ; ils persistent entre sessions.
// Pur côté logique d'application (testable) ; accès localStorage protégé SSR.

import { getTrade, type CatalogueItem } from "@/lib/demo/trades";

/** { [tradeId]: { [refPrestation]: prixHT } } */
export type PriceOverrides = Record<string, Record<string, number>>;

const STORAGE_KEY = "1minpro_demo_prix_v1";

export function loadOverrides(): PriceOverrides {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as PriceOverrides) : {};
  } catch {
    return {};
  }
}

function saveOverrides(o: PriceOverrides): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(o));
  } catch {
    /* ignore quota / mode privé */
  }
}

/** Surcharges d'un métier (réf → prix). */
export function overridesForTrade(tradeId: string): Record<string, number> {
  return loadOverrides()[tradeId] ?? {};
}

/** Mémorise (ou efface si null) le prix d'une prestation pour un métier. */
export function setOverride(tradeId: string, ref: string, prix: number | null): PriceOverrides {
  const all = loadOverrides();
  const trade = { ...(all[tradeId] ?? {}) };
  if (prix == null || Number.isNaN(prix)) delete trade[ref];
  else trade[ref] = Math.max(0, Math.round(prix * 100) / 100);
  const next = { ...all, [tradeId]: trade };
  if (Object.keys(trade).length === 0) delete next[tradeId];
  saveOverrides(next);
  return next;
}

export function clearTradeOverrides(tradeId: string): PriceOverrides {
  const all = loadOverrides();
  delete all[tradeId];
  saveOverrides(all);
  return all;
}

export function countOverrides(tradeId: string): number {
  return Object.keys(overridesForTrade(tradeId)).length;
}

/**
 * Renvoie le catalogue d'un métier avec les prix personnalisés appliqués.
 * Pur : prend les overrides en argument (utilisable côté serveur et tests).
 */
export function applyOverridesToCatalogue(
  tradeId: string,
  overrides: Record<string, number>
): CatalogueItem[] {
  const trade = getTrade(tradeId);
  if (!trade) return [];
  return trade.catalogue.map((item) =>
    overrides[item.ref] != null ? { ...item, prix_ht: overrides[item.ref] } : item
  );
}
