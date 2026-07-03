// Calcule les différences entre deux versions d'un devis.
// Utilisé pour l'aperçu visuel avant/après dans le chatbot.

import type { DevisContenu, LigneDevis } from "@/types/devis";
import { computeTotals } from "@/lib/devis/totals";

export type DiffType = "added" | "removed" | "modified" | "unchanged";

export interface LigneDiff {
  type: DiffType;
  index: number;
  before?: LigneDevis;
  after?: LigneDevis;
  changes?: Partial<Record<keyof LigneDevis, { before: unknown; after: unknown }>>;
}

export interface DevisDiff {
  lignes: LigneDiff[];
  totalHTBefore: number;
  totalHTAfter: number;
  totalTTCBefore: number;
  totalTTCAfter: number;
  hasChanges: boolean;
}

export function computeDiff(before: DevisContenu, after: DevisContenu): DevisDiff {
  const lignesDiff: LigneDiff[] = [];
  const maxLen = Math.max(before.lignes.length, after.lignes.length);

  for (let i = 0; i < maxLen; i++) {
    const lb = before.lignes[i];
    const la = after.lignes[i];

    if (!lb && la) {
      lignesDiff.push({ type: "added", index: i, after: la });
      continue;
    }
    if (lb && !la) {
      lignesDiff.push({ type: "removed", index: i, before: lb });
      continue;
    }
    if (lb && la) {
      const changes: LigneDiff["changes"] = {};
      let hasChange = false;

      const keys: (keyof LigneDevis)[] = ["description", "quantite", "unite", "prix_unitaire_ht", "tva"];
      for (const key of keys) {
        if (lb[key] !== la[key]) {
          changes[key] = { before: lb[key], after: la[key] };
          hasChange = true;
        }
      }

      lignesDiff.push({
        type: hasChange ? "modified" : "unchanged",
        index: i,
        before: lb,
        after: la,
        changes: hasChange ? changes : undefined,
      });
    }
  }

  return {
    lignes: lignesDiff,
    totalHTBefore: before.total_ht,
    totalHTAfter: after.total_ht,
    totalTTCBefore: before.total_ttc,
    totalTTCAfter: after.total_ttc,
    hasChanges: lignesDiff.some((d) => d.type !== "unchanged"),
  };
}

// Applique une liste d'opérations tool_use sur un devis (mode dry-run ou réel)
export function applyToolOps(
  devis: DevisContenu,
  ops: Array<{ tool: string; input: Record<string, unknown> }>,
  _catalogue?: Array<{ nom: string; prix_mo_unitaire_ht: number | null; unite: string }>
): DevisContenu {
  let lignes = [...devis.lignes];
  let conditions = devis.conditions;
  let delai = devis.delai_realisation;
  let validite = devis.validite_jours;

  for (const { tool, input } of ops) {
    switch (tool) {
      case "add_line": {
        const newLigne: Omit<LigneDevis, "total_ht"> = {
          description: input.description as string,
          quantite: input.quantite as number,
          unite: input.unite as LigneDevis["unite"],
          prix_unitaire_ht: input.prix_unitaire_ht as number,
          tva: input.tva as LigneDevis["tva"],
        };
        const pos = typeof input.position === "number" && input.position >= 0 ? input.position : lignes.length;
        lignes.splice(pos, 0, { ...newLigne, total_ht: newLigne.quantite * newLigne.prix_unitaire_ht });
        break;
      }

      case "remove_line": {
        const idx = input.line_index as number;
        if (idx >= 0 && idx < lignes.length) lignes.splice(idx, 1);
        break;
      }

      case "modify_line": {
        const idx = input.line_index as number;
        if (idx >= 0 && idx < lignes.length) {
          lignes[idx] = {
            ...lignes[idx],
            ...(input.description !== undefined ? { description: input.description as string } : {}),
            ...(input.quantite !== undefined ? { quantite: input.quantite as number } : {}),
            ...(input.prix_unitaire_ht !== undefined ? { prix_unitaire_ht: input.prix_unitaire_ht as number } : {}),
            ...(input.tva !== undefined ? { tva: input.tva as LigneDevis["tva"] } : {}),
          };
          lignes[idx].total_ht = lignes[idx].quantite * lignes[idx].prix_unitaire_ht;
        }
        break;
      }

      case "apply_discount": {
        const type = input.type as "pct" | "montant";
        const value = input.value as number;
        const scope = input.scope as string;

        lignes = lignes.map((l) => {
          // Heuristique scope : "mo_only" cible les lignes sans "fourniture"/"matériau" dans le titre
          if (scope === "mo_only" && /fourni|matér|plac|rail|vis|laine|roche|polyur/i.test(l.description)) return l;
          if (scope === "materiaux_only" && !/fourni|matér|plac|rail|vis|laine|roche|polyur/i.test(l.description)) return l;

          let newPrix = l.prix_unitaire_ht;
          if (type === "pct") newPrix = l.prix_unitaire_ht * (1 - value / 100);
          else newPrix = Math.max(0, l.prix_unitaire_ht - value / lignes.length);

          return { ...l, prix_unitaire_ht: Math.round(newPrix * 100) / 100, total_ht: Math.round(newPrix * l.quantite * 100) / 100 };
        });
        break;
      }

      case "change_tva_rate": {
        const taux = input.taux as LigneDevis["tva"];
        const scope = input.scope as string;
        if (scope === "all") {
          lignes = lignes.map((l) => ({ ...l, tva: taux }));
        } else if (scope === "line" && typeof input.line_index === "number") {
          const idx = input.line_index as number;
          if (idx >= 0 && idx < lignes.length) lignes[idx] = { ...lignes[idx], tva: taux };
        }
        break;
      }

      case "update_conditions": {
        if (input.conditions !== undefined) conditions = input.conditions as string;
        if (input.delai_realisation !== undefined) delai = input.delai_realisation as string;
        if (input.validite_jours !== undefined) validite = input.validite_jours as number;
        break;
      }

      case "search_catalog":
        // read-only — pas d'effet sur le devis
        break;
    }
  }

  // Recalcul des totaux côté serveur
  const { lignesWithTotals, total_ht, total_tva, total_ttc } = computeTotals(
    lignes.map((l) => ({
      description: l.description,
      quantite: l.quantite,
      unite: l.unite,
      prix_unitaire_ht: l.prix_unitaire_ht,
      tva: l.tva,
    }))
  );

  return {
    ...devis,
    lignes: lignesWithTotals,
    total_ht,
    total_tva,
    total_ttc,
    conditions,
    delai_realisation: delai,
    validite_jours: validite,
  };
}
