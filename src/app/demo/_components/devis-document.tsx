"use client";

import type { DemoDevis } from "@/lib/demo/generator";
import { euros, nombre, dateFr, dateFrPlus } from "@/lib/demo/format";
import type { EditHighlight } from "./command-bar";

// Devis « document A4 » thémé : couleurs, rayon, ombre et police d'affichage
// suivent le thème actif (variables --d-*). Surlignage live des lignes modifiées.

export function DevisDocument({
  devis,
  accent,
  highlight,
}: {
  devis: DemoDevis;
  accent: string;
  highlight?: EditHighlight;
}) {
  const { contenu, artisan, client } = devis;
  const acompte =
    Math.round(contenu.total_ttc * (devis.acomptePct / 100) * 100) / 100;

  const parTaux = new Map<number, { base: number; tva: number }>();
  for (const l of contenu.lignes) {
    const cur = parTaux.get(l.tva) ?? { base: 0, tva: 0 };
    cur.base += l.total_ht;
    cur.tva += (l.total_ht * l.tva) / 100;
    parTaux.set(l.tva, cur);
  }
  const tauxTries = [...parTaux.entries()].sort((a, b) => a[0] - b[0]);
  const added = new Set(highlight?.added ?? []);
  const modified = new Set(highlight?.modified ?? []);

  return (
    <div
      id="devis-print"
      className="d-surface mx-auto w-full max-w-3xl overflow-hidden text-stone-800 print:shadow-none print:ring-0"
    >
      {/* Filet accent du thème */}
      <div className="h-1.5 w-full" style={{ backgroundColor: accent }} />

      <div className="p-7 sm:p-9">
        {/* En-tête */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="font-display text-2xl font-bold tracking-tight text-stone-900">
              {artisan.raisonSociale}
            </div>
            <div className="mt-0.5 text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: accent }}>
              {artisan.metier}
            </div>
            <div className="mt-2 text-[11px] leading-relaxed text-stone-500">
              {artisan.adresse}
              <br />
              Tél. {artisan.telephone} · {artisan.email}
              <br />
              SIRET {artisan.siret}
            </div>
          </div>
          <div className="text-right">
            <div className="font-display text-3xl font-bold uppercase tracking-tight text-stone-900">
              Devis
            </div>
            <div className="mt-1 text-[11px] leading-relaxed text-stone-500">
              N° {devis.numero}
              <br />
              Émis le {dateFr(devis.date)}
              <br />
              Valable jusqu’au {dateFrPlus(devis.date, contenu.validite_jours ?? 30)}
            </div>
          </div>
        </div>

        {/* Client + objet */}
        <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-stone-200/60 bg-stone-50/80 p-3.5 text-xs ring-1 ring-stone-100">
            <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-stone-400">
              Client
            </div>
            <div className="mt-1.5 font-semibold text-stone-700">{client.nom}</div>
            <div className="text-stone-500">{client.adresse}</div>
          </div>
          <div className="rounded-xl border border-stone-200/60 bg-stone-50/80 p-3.5 text-xs ring-1 ring-stone-100">
            <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-stone-400">
              Objet des travaux
            </div>
            <div className="mt-1.5 font-semibold text-stone-700">{contenu.titre}</div>
            {contenu.delai_realisation && (
              <div className="text-stone-500">Délai estimé : {contenu.delai_realisation}</div>
            )}
          </div>
        </div>

        {/* Tableau — défilable horizontalement. Les 6 colonnes ne tiennent pas dans
            375 px : sans ça, « P.U. HT », « TVA » et « Total HT » sont rognées et
            aucun geste ne permet de les atteindre. Même technique que DataTableShell. */}
        <div
          role="region"
          aria-label="Détail des postes du devis"
          tabIndex={0}
          className="mt-6 overflow-x-auto rounded-xl ring-1 ring-stone-200 outline-none focus-visible:ring-2 focus-visible:ring-stone-400 print:overflow-visible"
        >
          <table className="w-full min-w-[420px] border-collapse text-xs">
            <thead>
              <tr
                className="text-left text-[10px] uppercase tracking-[0.12em] text-white/85"
                style={{ backgroundColor: "var(--d-table-head)" }}
              >
                <th className="px-3.5 py-2.5 font-semibold">Désignation</th>
                <th className="px-2 py-2.5 text-right font-semibold">Qté</th>
                <th className="px-2 py-2.5 text-left font-semibold">Unité</th>
                <th className="px-2 py-2.5 text-right font-semibold">P.U. HT</th>
                <th className="px-2 py-2.5 text-right font-semibold">TVA</th>
                <th className="px-3.5 py-2.5 text-right font-semibold">Total HT</th>
              </tr>
            </thead>
            <tbody>
              {contenu.lignes.map((l, i) => (
                <tr
                  key={i}
                  className={cnRow(i, added, modified)}
                >
                  <td className="px-3.5 py-2.5 align-top font-medium text-stone-700">
                    {l.description}
                  </td>
                  <td className="px-2 py-2.5 text-right align-top tabular-nums text-stone-600">
                    {nombre(l.quantite)}
                  </td>
                  <td className="px-2 py-2.5 align-top text-stone-400">{l.unite}</td>
                  <td className="px-2 py-2.5 text-right align-top tabular-nums text-stone-600">
                    {euros(l.prix_unitaire_ht)}
                  </td>
                  <td className="px-2 py-2.5 text-right align-top tabular-nums text-stone-400">
                    {nombre(l.tva)}%
                  </td>
                  <td className="px-3.5 py-2.5 text-right align-top font-semibold tabular-nums text-stone-900">
                    {euros(l.total_ht)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totaux */}
        <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:justify-between">
          <div className="max-w-xs text-[11px] leading-relaxed text-stone-500">
            {tauxTries.length > 1 && (
              <div className="mb-2">
                <span className="font-semibold text-stone-600">Détail TVA :</span>
                <ul className="mt-1 space-y-0.5">
                  {tauxTries.map(([taux, v]) => (
                    <li key={taux} className="tabular-nums">
                      {nombre(taux)}% sur {euros(v.base)} → {euros(v.tva)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="d-surface-2 rounded-lg px-3 py-2 text-stone-700">
              Acompte à la commande ({devis.acomptePct}%) :{" "}
              <span className="font-bold d-accent-text">{euros(acompte)}</span>
            </div>
          </div>

          <div className="w-full max-w-xs space-y-1.5 text-sm">
            <div className="flex justify-between text-stone-500">
              <span>Total HT</span>
              <span className="tabular-nums">{euros(contenu.total_ht)}</span>
            </div>
            <div className="flex justify-between text-stone-500">
              <span>TVA</span>
              <span className="tabular-nums">{euros(contenu.total_tva)}</span>
            </div>
            <div
              className="flex items-center justify-between rounded-xl px-3.5 py-3 font-display text-lg font-bold text-white shadow-sm"
              style={{ backgroundColor: accent }}
            >
              <span>Total TTC</span>
              <span className="tabular-nums">{euros(contenu.total_ttc)}</span>
            </div>
          </div>
        </div>

        {/* Conditions */}
        {contenu.conditions && (
          <div className="mt-6 rounded-xl border border-stone-200/60 bg-stone-50/70 p-3.5 text-[11px] leading-relaxed text-stone-500 ring-1 ring-stone-100">
            <span className="font-semibold text-stone-600">Conditions : </span>
            {contenu.conditions}
          </div>
        )}

        {/* Mentions légales */}
        <div className="mt-5 border-t border-stone-200 pt-3.5 text-[10px] leading-relaxed text-stone-400">
          {artisan.assuranceDecennale} · Devis gratuit et sans engagement · Acompte de{" "}
          {devis.acomptePct}% à la signature · TVA acquittée sur les encaissements · En cas
          de litige, médiation de la consommation disponible. Bon pour accord (date +
          signature précédée de « lu et approuvé ») :
          <div className="mt-6 flex justify-end">
            <div className="h-16 w-52 rounded-lg border border-dashed border-stone-300" />
          </div>
        </div>
      </div>
    </div>
  );
}

function cnRow(i: number, added: Set<number>, modified: Set<number>): string {
  const base = i % 2 === 0 ? "bg-white" : "bg-stone-50/50";
  if (added.has(i)) return `${base} demo-row-added`;
  if (modified.has(i)) return `${base} demo-row-modified`;
  return base;
}
