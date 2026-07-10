import type { SupabaseClient } from "@supabase/supabase-js";
import type { DevisContenu } from "@/types/devis";

/**
 * Observations de prix — le carburant du flywheel « l'IA qui connaît TES prix ».
 *
 * À chaque devis sauvegardé, on diffe chaque ligne VALIDÉE par l'artisan contre la
 * ligne PROPOSÉE par l'IA (si le devis vient d'une génération). L'écart est le signal
 * de calibrage : plus l'artisan corrige peu, plus le modèle est déjà juste sur ses prix.
 *
 * `buildPrixObservations` est **pure** (comme `computeTotals`) → testable sans I/O.
 * L'écriture en base (`logPrixObservations`) est *skip-gracieux* : si la table n'existe
 * pas encore (migration 006 non appliquée) ou si l'insert échoue, on log et on continue
 * sans jamais casser la sauvegarde du devis.
 */

export type PrixObservationSource = "generation" | "edit_manuel" | "edit_ia";

export type PrixObservation = {
  description: string;
  description_norm: string;
  unite: string;
  quantite: number;
  tva: number;
  prix_unitaire_ht: number;
  prix_ia_ht: number | null;
  edite: boolean;
  ecart_pct: number | null;
  source: PrixObservationSource;
};

/** Écart de prix en-deçà duquel on considère validé == proposé (arrondi au centime). */
const EPSILON_EUR = 0.01;

/** Normalise un libellé d'ouvrage pour regrouper les mêmes prestations dans le temps. */
export function normalizeDescription(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // enlève les accents (diacritiques combinants)
    .replace(/\s+/g, " ");
}

type LigneLike = {
  description: string;
  unite: string;
  quantite: number;
  tva: number;
  prix_unitaire_ht: number;
};

/**
 * Construit les observations de prix d'un devis sauvegardé.
 *
 * Le rapprochement lignes validées ↔ lignes proposées se fait par libellé normalisé
 * (robuste au ré-ordonnancement). Une proposition n'est consommée qu'une fois : deux
 * lignes de même libellé se rapprochent dans l'ordre. Si un libellé validé n'a pas de
 * correspondance (l'artisan a renommé la ligne), `prix_ia_ht` reste `null` et `edite`
 * `false` — on ne prétend pas mesurer un écart qu'on ne peut pas attribuer.
 */
export function buildPrixObservations(
  validated: Pick<DevisContenu, "lignes">,
  proposition: Pick<DevisContenu, "lignes"> | null,
  source: PrixObservationSource
): PrixObservation[] {
  // Index des prix proposés par libellé normalisé (files pour gérer les doublons).
  const proposedByNorm = new Map<string, number[]>();
  if (proposition) {
    for (const l of proposition.lignes as LigneLike[]) {
      const key = normalizeDescription(l.description);
      const bucket = proposedByNorm.get(key);
      if (bucket) bucket.push(l.prix_unitaire_ht);
      else proposedByNorm.set(key, [l.prix_unitaire_ht]);
    }
  }

  return (validated.lignes as LigneLike[]).map((l) => {
    const norm = normalizeDescription(l.description);
    const bucket = proposedByNorm.get(norm);
    const prixIa = bucket && bucket.length ? (bucket.shift() as number) : null;

    const edite =
      prixIa !== null && Math.abs(l.prix_unitaire_ht - prixIa) > EPSILON_EUR;
    const ecartPct =
      prixIa !== null && prixIa !== 0
        ? Math.round(((l.prix_unitaire_ht - prixIa) / prixIa) * 1000) / 10
        : null;

    return {
      description: l.description,
      description_norm: norm,
      unite: l.unite,
      quantite: l.quantite,
      tva: l.tva,
      prix_unitaire_ht: l.prix_unitaire_ht,
      prix_ia_ht: prixIa,
      edite,
      ecart_pct: ecartPct,
      source,
    };
  });
}

/**
 * Persiste les observations de prix. *Skip-gracieux* : ne jette jamais — si la table
 * est absente (migration 006 non appliquée) ou l'insert échoue, on trace et on continue.
 *
 * Le client est typé `SupabaseClient` en import *de type* (aucun code server-only
 * embarqué) → ce module reste importable tel quel par les tests côté node.
 */
export async function logPrixObservations(
  supabase: SupabaseClient,
  artisanId: string,
  devisId: string,
  observations: PrixObservation[]
): Promise<void> {
  if (!observations.length) return;
  const rows = observations.map((o) => ({
    ...o,
    artisan_id: artisanId,
    devis_id: devisId,
  }));
  try {
    const { error } = await supabase.from("prix_observations").insert(rows);
    if (error) {
      console.error("[prix_observations] insert échoué:", error.message);
    }
  } catch (err) {
    console.error(
      "[prix_observations] insert échoué:",
      err instanceof Error ? err.message : String(err)
    );
  }
}
