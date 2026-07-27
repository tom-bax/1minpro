/**
 * Taux d'édition des prix — **le cadran du flywheel « TES prix »** (pur, testable).
 *
 * À chaque devis, `prix_observations` enregistre si l'artisan a corrigé le prix proposé
 * par l'IA (`edite`) et de combien (`ecart_pct`). Le signal qui compte n'est pas le taux
 * absolu mais sa **tendance** : s'il baisse dans le temps, l'IA connaît de mieux en mieux
 * les prix de l'artisan → le flywheel tourne (risque R2/R3 en voie de validation).
 */

export type PrixObservationRow = {
  edite: boolean | null;
  ecart_pct: number | null;
  created_at: string | null;
};

export type PrixEditTrend = "improving" | "worsening" | "stable";

export type PrixEditStats = {
  /** Nombre d'observations (lignes de devis chiffrées). */
  total: number;
  /** % de lignes dont l'artisan a corrigé le prix de l'IA (`null` si aucune donnée). */
  editRatePct: number | null;
  /** Écart absolu moyen (%) quand il corrige — l'ampleur des corrections. */
  avgAbsEcartPct: number | null;
  /** Tendance récent vs début (`null` si pas assez de données). */
  trend: PrixEditTrend | null;
  recentRatePct: number | null;
  earlierRatePct: number | null;
};

/**
 * Fenêtre d'observation : on ne regarde que les N dernières lignes chiffrées.
 *
 * `prix_observations` reçoit une ligne PAR POSTE de devis (≈ 5 à 10 par devis) :
 * elle franchit le plafond de 1000 lignes de l'API Supabase vers 150 devis. Au-delà,
 * une requête non bornée renvoie un sous-ensemble ARBITRAIRE (tri interne `ctid`) —
 * et la tendance calculée dessus ne veut plus rien dire. Borner explicitement aux
 * plus récentes rend l'indicateur déterministe, et le rend surtout plus juste :
 * ce qui compte ici, c'est le comportement récent.
 */
export const PRIX_OBSERVATION_WINDOW = 1000;

/** En dessous de ce volume, une tendance n'est pas significative. */
const MIN_FOR_TREND = 6;
/** Variation (points de %) en deçà de laquelle la tendance est « stable ». */
const TREND_EPSILON = 0.05;

function toMs(iso: string | null): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

export function computePrixEditStats(
  rows: readonly PrixObservationRow[]
): PrixEditStats {
  const total = rows.length;
  if (total === 0) {
    return {
      total: 0,
      editRatePct: null,
      avgAbsEcartPct: null,
      trend: null,
      recentRatePct: null,
      earlierRatePct: null,
    };
  }

  const editedCount = rows.filter((r) => r.edite === true).length;

  const ecarts = rows
    .filter((r) => r.edite === true && r.ecart_pct != null)
    .map((r) => Math.abs(r.ecart_pct as number));
  const avgAbsEcartPct = ecarts.length
    ? Math.round((ecarts.reduce((s, x) => s + x, 0) / ecarts.length) * 10) / 10
    : null;

  let trend: PrixEditTrend | null = null;
  let recentRatePct: number | null = null;
  let earlierRatePct: number | null = null;

  if (total >= MIN_FOR_TREND) {
    const sorted = [...rows].sort((a, b) => toMs(a.created_at) - toMs(b.created_at));
    const mid = Math.floor(sorted.length / 2);
    const earlier = sorted.slice(0, mid);
    const recent = sorted.slice(mid);
    const earlierRate = earlier.filter((r) => r.edite === true).length / earlier.length;
    const recentRate = recent.filter((r) => r.edite === true).length / recent.length;
    recentRatePct = Math.round(recentRate * 100);
    earlierRatePct = Math.round(earlierRate * 100);
    const delta = recentRate - earlierRate;
    trend =
      delta <= -TREND_EPSILON ? "improving" : delta >= TREND_EPSILON ? "worsening" : "stable";
  }

  return {
    total,
    editRatePct: Math.round((editedCount / total) * 100),
    avgAbsEcartPct,
    trend,
    recentRatePct,
    earlierRatePct,
  };
}
