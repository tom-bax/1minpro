"use client";

import { useState } from "react";
import { getTrade } from "@/lib/demo/trades";
import {
  overridesForTrade,
  setOverride,
  clearTradeOverrides,
} from "@/lib/demo/learned-prices";
import { euros } from "@/lib/demo/format";

// « Mes tarifs » : l'artisan calibre ses prix une fois, l'app les mémorise
// (localStorage) et tous ses prochains devis les utilisent.

export function TarifsPanel({
  tradeId,
  accent,
  onClose,
  onSaved,
}: {
  tradeId: string;
  accent: string;
  onClose: () => void;
  onSaved: (overrides: Record<string, number>) => void;
}) {
  const trade = getTrade(tradeId);
  const initial = overridesForTrade(tradeId);
  // Valeur saisie par réf (string pour permettre le champ vide).
  const [values, setValues] = useState<Record<string, string>>(() => {
    const v: Record<string, string> = {};
    for (const item of trade?.catalogue ?? []) {
      v[item.ref] = initial[item.ref] != null ? String(initial[item.ref]) : "";
    }
    return v;
  });

  if (!trade) return null;

  function save() {
    for (const item of trade!.catalogue) {
      const raw = (values[item.ref] ?? "").replace(",", ".").trim();
      const num = raw === "" ? null : parseFloat(raw);
      const keep = num != null && Number.isFinite(num) && num !== item.prix_ht;
      setOverride(tradeId, item.ref, keep ? num : null);
    }
    onSaved(overridesForTrade(tradeId));
    onClose();
  }

  function reset() {
    clearTradeOverrides(tradeId);
    const cleared: Record<string, string> = {};
    for (const item of trade!.catalogue) cleared[item.ref] = "";
    setValues(cleared);
    onSaved({});
  }

  const modifies = Object.values(values).filter(
    (v, i) => v.trim() !== "" && parseFloat(v.replace(",", ".")) !== trade.catalogue[i]?.prix_ht
  ).length;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-foreground">Mes tarifs — {trade.label}</h2>
          <p className="text-sm text-muted-foreground">
            Renseigne tes vrais prix HT. L’app s’en souvient et tes prochains devis
            les utiliseront automatiquement.
          </p>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg border border-input px-3 py-1.5 text-sm font-medium hover:bg-muted"
        >
          Fermer
        </button>
      </div>

      <div className="max-h-[55vh] space-y-1.5 overflow-y-auto pr-1">
        {trade.catalogue.map((item) => (
          <div
            key={item.ref}
            className="flex items-center gap-3 rounded-lg border border-slate-100 bg-card px-3 py-2"
          >
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-foreground">
                {item.designation}
              </div>
              <div className="text-[11px] text-muted-foreground">
                défaut {euros(item.prix_ht)} / {item.unite}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <input
                inputMode="decimal"
                value={values[item.ref] ?? ""}
                onChange={(e) =>
                  setValues((v) => ({ ...v, [item.ref]: e.target.value }))
                }
                placeholder={String(item.prix_ht)}
                className="w-24 rounded-lg border border-input bg-background px-2 py-1.5 text-right text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
              />
              <span className="text-xs text-muted-foreground">€/{item.unite}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={save}
          className="rounded-lg px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
          style={{ backgroundColor: accent }}
        >
          Enregistrer mes tarifs{modifies > 0 ? ` (${modifies})` : ""}
        </button>
        <button
          onClick={reset}
          className="rounded-lg border border-input px-4 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted"
        >
          Revenir aux prix par défaut
        </button>
      </div>
    </div>
  );
}
