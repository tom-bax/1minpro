"use client";

import { useState } from "react";
import {
  type FeedbackRecord,
  summarize,
  toCSV,
  clearFeedback,
} from "@/lib/demo/feedback";
import { euros } from "@/lib/demo/format";

const PRIX_LABEL: Record<string, string> = {
  "0": "0 €",
  "9_19": "9–19 €",
  "20_39": "20–39 €",
  "40_69": "40–69 €",
  "70_plus": "70 €+",
};
const JUSTESSE_LABEL: Record<string, string> = {
  trop_bas: "Trop bas",
  un_peu_bas: "Un peu bas",
  justes: "Justes",
  un_peu_hauts: "Un peu hauts",
  trop_hauts: "Trop hauts",
};
const RECO_LABEL: Record<string, string> = {
  oui: "Oui",
  peut_etre: "Peut-être",
  non: "Non",
};

function downloadCSV(records: FeedbackRecord[]) {
  const csv = "﻿" + toCSV(records); // BOM pour Excel FR
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `1minpro-avis-artisans-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
      <div className="text-2xl font-black text-foreground">{value}</div>
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      {sub && <div className="mt-0.5 text-[11px] text-muted-foreground/80">{sub}</div>}
    </div>
  );
}

export function ResultsPanel({
  records,
  onClose,
  onReset,
  onResetLimit,
}: {
  records: FeedbackRecord[];
  onClose: () => void;
  onReset: () => void;
  onResetLimit?: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [limitReset, setLimitReset] = useState(false);
  const s = summarize(records);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">
            Synthèse des avis ({s.total})
          </h2>
          <p className="text-sm text-muted-foreground">
            Vue privée pour Tom — les artisans ne voient pas cet écran.
          </p>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg border border-input px-3 py-1.5 text-sm font-medium hover:bg-muted"
        >
          Fermer
        </button>
      </div>

      {/* Limite de devis : reset entre deux artisans */}
      {onResetLimit && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-input bg-muted/40 p-3 text-sm">
          <div>
            <div className="font-semibold text-foreground">Limite : 3 devis / utilisateur</div>
            <div className="text-xs text-muted-foreground">
              Réinitialise le compteur avant de passer à l’artisan suivant.
            </div>
          </div>
          <button
            onClick={() => {
              onResetLimit();
              setLimitReset(true);
              setTimeout(() => setLimitReset(false), 2500);
            }}
            className="shrink-0 rounded-lg bg-foreground px-3 py-1.5 text-xs font-semibold text-background hover:opacity-90"
          >
            {limitReset ? "✓ Réinitialisé" : "Réinitialiser le compteur"}
          </button>
        </div>
      )}

      {s.total === 0 ? (
        <div className="rounded-xl border border-dashed border-input p-8 text-center text-sm text-muted-foreground">
          Aucun avis pour l’instant. Lance la démo et fais-la tester à un artisan :
          les retours s’accumulent ici automatiquement.
        </div>
      ) : (
        <>
          {/* Stats clés */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat
              label="Crédibilité moyenne"
              value={s.credibiliteMoyenne != null ? `${s.credibiliteMoyenne}/5` : "—"}
            />
            <Stat
              label="Prix /mois acceptable"
              value={s.prixAboMoyen != null ? euros(s.prixAboMoyen) : "—"}
              sub="moyenne déclarée"
            />
            <Stat
              label="Recommandent"
              value={`${s.recommandentOui}/${s.total}`}
              sub={`${s.recommandentNon} non`}
            />
            <Stat
              label="Prix jugés justes"
              value={`${s.prixJustes}/${s.total}`}
              sub={`${s.prixTropBas} bas · ${s.prixTropHauts} hauts`}
            />
          </div>

          {/* Verbatims + détail */}
          <div className="space-y-3">
            {records.map((r) => (
              <div
                key={r.id}
                className="rounded-xl bg-card p-4 text-sm ring-1 ring-foreground/10"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold">
                    {r.metierLabel}
                  </span>
                  {r.prenomArtisan && (
                    <span className="text-xs font-medium text-foreground">
                      {r.prenomArtisan}
                    </span>
                  )}
                  <span className="text-xs text-muted-foreground">
                    devis {euros(r.montantTtc)} TTC
                  </span>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {r.answers.credibilite ?? "—"}/5 ·{" "}
                    {r.answers.prixAbo ? PRIX_LABEL[r.answers.prixAbo] : "—"}/mois ·{" "}
                    {r.answers.recommande ? RECO_LABEL[r.answers.recommande] : "—"}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>
                    Prix :{" "}
                    {r.answers.justessePrix
                      ? JUSTESSE_LABEL[r.answers.justessePrix]
                      : "—"}
                  </span>
                  <span>Chantier : « {truncate(r.chantier, 70)} »</span>
                </div>
                {r.answers.manque && (
                  <div className="mt-2 rounded-lg bg-muted/50 p-2 text-sm text-foreground">
                    💬 {r.answers.manque}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => downloadCSV(records)}
              className="rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-background hover:opacity-90"
            >
              Exporter en CSV (Excel)
            </button>
            {!confirmReset ? (
              <button
                onClick={() => setConfirmReset(true)}
                className="rounded-lg border border-input px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-muted"
              >
                Effacer tous les avis
              </button>
            ) : (
              <button
                onClick={() => {
                  clearFeedback();
                  onReset();
                  setConfirmReset(false);
                }}
                className="rounded-lg bg-destructive/10 px-4 py-2 text-sm font-semibold text-destructive hover:bg-destructive/20"
              >
                Confirmer la suppression définitive
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}
